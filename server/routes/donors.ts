import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { locMatches, maskPhone, param, resolveCityCoords } from "../config";
import { logAudit } from "../services/audit";
import {
  BADGE_CATALOG,
  BloodGroup,
  MEDICAL_DISCLAIMER,
  MIN_DONATION_INTERVAL_DAYS,
  calculateAgeFromDob,
  daysSinceDate,
  haversineKm,
  isCompatible,
} from "../../shared/blood";
import { donorProfileSchema } from "../../shared/schemas";

const router = Router();

// Public & authenticated Smart Donor Search (privacy-protected)
router.get(
  "/search",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const bloodGroup = req.query.bloodGroup as BloodGroup | undefined;
    const state = (req.query.state as string | undefined)?.trim().toLowerCase();
    const district = (req.query.district as string | undefined)?.trim().toLowerCase();
    const city = (req.query.city as string | undefined)?.trim().toLowerCase();
    const availability = req.query.availability as string | undefined;
    const verifiedOnly = req.query.verified === "true";
    const includeCompatible = req.query.compatible !== "false";
    const lat = req.query.lat ? Number(req.query.lat) : 15.3647;
    const lng = req.query.lng ? Number(req.query.lng) : 75.124;

    const donors = await prisma.donorProfile.findMany({
      where: { emergencyConsent: true },
      orderBy: { registeredAt: "desc" },
    });

    const filtered = donors
      .filter((d) => {
        if (bloodGroup) {
          const match = includeCompatible
            ? isCompatible(d.bloodGroup as BloodGroup, bloodGroup)
            : d.bloodGroup === bloodGroup;
          if (!match) return false;
        }
        if (!locMatches(d.state, state)) return false;
        if (!locMatches(d.district, district)) return false;
        if (!locMatches(d.city, city)) return false;
        if (availability && availability !== "ALL" && d.availability !== availability) return false;
        if (verifiedOnly && !d.verified) return false;
        return true;
      })
      .map((d) => {
        const distanceKm = haversineKm(lat, lng, d.lat, d.lng);
        // Fuzz coordinates slightly (~1km) for donor location privacy
        const fuzzedLat = Number((d.lat + ((d.id.charCodeAt(0) % 7) - 3) * 0.004).toFixed(4));
        const fuzzedLng = Number((d.lng + ((d.id.charCodeAt(1) % 7) - 3) * 0.004).toFixed(4));
        return {
          id: d.id,
          donorCode: d.donorCode,
          fullName: d.fullName,
          bloodGroup: d.bloodGroup,
          state: d.state,
          district: d.district,
          city: d.city,
          availability: d.availability,
          verified: d.verified,
          distanceKm,
          lat: fuzzedLat,
          lng: fuzzedLng,
          maskedPhone: maskPhone(d.phone),
          exactMatch: bloodGroup ? d.bloodGroup === bloodGroup : true,
          lastDonationDate: d.lastDonationDate,
          isDemo: d.isDemo,
        };
      })
      .sort((a, b) => Number(b.exactMatch) - Number(a.exactMatch) || a.distanceKm - b.distanceKm);

    res.json({ donors: filtered, disclaimer: MEDICAL_DISCLAIMER });
  })
);

// Donor Registration / Profile Upsert (enforces 18+ strictly)
router.post(
  "/register",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = donorProfileSchema.parse(req.body);
    const age = calculateAgeFromDob(data.dob);
    if (age < 18) {
      throw new AppError(400, "Only individuals aged 18 or above may register as active donors.");
    }

    let userId = req.user?.id;
    if (!userId) {
      const email = data.email || `donor-${Date.now()}@lifelink.local`;
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        throw new AppError(409, "An account with this email already exists. Please log in first to update your donor profile.");
      }
      const u = await prisma.user.create({
        data: {
          email,
          phone: data.phone,
          fullName: data.fullName,
          passwordHash: await bcrypt.hash(crypto.randomBytes(12).toString("hex"), 8),
          role: "DONOR",
          verified: false,
        },
      });
      userId = u.id;
    }

    const coords = resolveCityCoords(data.city, data.lat, data.lng, data.district);
    const existingProfile = await prisma.donorProfile.findUnique({ where: { userId } });

    const profile = existingProfile
      ? await prisma.donorProfile.update({
          where: { userId },
          data: {
            fullName: data.fullName,
            dob: new Date(data.dob),
            age,
            bloodGroup: data.bloodGroup,
            gender: data.gender,
            heightCm: data.heightCm,
            weightKg: data.weightKg,
            diseases: data.diseases || "None",
            phone: data.phone,
            state: data.state,
            district: data.district,
            city: data.city,
            locationArea: data.locationArea || null,
            lat: coords.lat,
            lng: coords.lng,
            lastDonationDate: data.lastDonationDate ? new Date(data.lastDonationDate) : null,
            donationHistory: data.donationHistory || null,
            availability: data.availability,
            emergencyConsent: data.emergencyConsent,
          },
        })
      : await prisma.donorProfile.create({
          data: {
            userId,
            donorCode: "LL-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
            fullName: data.fullName,
            dob: new Date(data.dob),
            age,
            bloodGroup: data.bloodGroup,
            gender: data.gender,
            heightCm: data.heightCm,
            weightKg: data.weightKg,
            diseases: data.diseases || "None",
            phone: data.phone,
            state: data.state,
            district: data.district,
            city: data.city,
            locationArea: data.locationArea || null,
            lat: coords.lat,
            lng: coords.lng,
            lastDonationDate: data.lastDonationDate ? new Date(data.lastDonationDate) : null,
            donationHistory: data.donationHistory || null,
            availability: data.availability,
            emergencyConsent: data.emergencyConsent,
          },
        });

    await logAudit({
      actorId: userId,
      action: "DONOR_PROFILE_SAVED",
      targetType: "DONOR",
      targetId: profile.id,
      details: `DonorCode: ${profile.donorCode}, Group: ${profile.bloodGroup}`,
    });

    res.status(existingProfile ? 200 : 201).json({ donor: profile });
  })
);

// Authenticated Donor Card + HemoHeroes Achievements
router.get(
  "/me/card",
  requireAuth,
  asyncHandler(async (req, res) => {
    const profile = await prisma.donorProfile.findUnique({
      where: { userId: req.user!.id },
      include: { achievements: true, donations: { include: { bloodBank: true }, orderBy: { donatedAt: "desc" } } },
    });
    if (!profile) {
      throw new AppError(404, "Complete donor registration to generate your Digital Donor Card.");
    }
    const daysSince = daysSinceDate(profile.lastDonationDate?.toISOString());
    res.json({
      card: {
        donorCode: profile.donorCode,
        fullName: profile.fullName,
        bloodGroup: profile.bloodGroup,
        verified: profile.verified,
        registeredAt: profile.registeredAt,
        city: profile.city,
        state: profile.state,
        donationsCount: profile.donations.length,
        daysSinceLastDonation: daysSince,
        nextEligibleInDays: daysSince !== null && daysSince < MIN_DONATION_INTERVAL_DAYS ? MIN_DONATION_INTERVAL_DAYS - daysSince : 0,
      },
      achievements: profile.achievements,
      badgeCatalog: BADGE_CATALOG,
      donations: profile.donations,
    });
  })
);

// Public Privacy-Safe QR Verification endpoint (no phone, email, or home address)
router.get(
  "/verify/:donorCode",
  asyncHandler(async (req, res) => {
    const profile = await prisma.donorProfile.findUnique({
      where: { donorCode: param(req.params.donorCode) },
      include: { achievements: true },
    });
    if (!profile) {
      throw new AppError(404, "Donor ID not found.");
    }
    const initials = profile.fullName
      .split(/\s+/)
      .map((part) => part[0]?.toUpperCase() || "")
      .join(".");

    res.json({
      verification: {
        donorCode: profile.donorCode,
        displayInitials: initials || "Donor",
        bloodGroup: profile.bloodGroup,
        verified: profile.verified,
        registeredAt: profile.registeredAt,
        badgesCount: profile.achievements.length,
        isDemo: profile.isDemo,
        privacyNote: "Private contact and address details are hidden on public QR verification.",
      },
    });
  })
);

// Preliminary Eligibility Questionnaire (non-diagnostic)
router.post(
  "/eligibility",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const age = Number(req.body.age || 0);
    const weightOk = Boolean(req.body.weightOk);
    const recentIllness = Boolean(req.body.recentIllness);
    const lastDonationDate = req.body.lastDonationDate ? String(req.body.lastDonationDate) : null;
    const daysSince = daysSinceDate(lastDonationDate);

    const flags: string[] = [];
    if (age < 18 || age > 65) flags.push("General voluntary donor age guideline is 18–65 years.");
    if (!weightOk) flags.push("Minimum weight guideline is typically 50 kg (or blood bank threshold).");
    if (recentIllness) flags.push("Recent fever, infection, or medication should be reviewed by medical staff.");
    if (daysSince !== null && daysSince < MIN_DONATION_INTERVAL_DAYS) {
      flags.push(`Minimum 90-day interval between whole blood donations (${MIN_DONATION_INTERVAL_DAYS - daysSince} days remaining).`);
    }

    const summaryNote =
      flags.length === 0
        ? "No preliminary flags detected based on self-reported answers. Final screening and medical clearance must be performed by qualified blood-bank staff."
        : flags.join(" ");

    let donorId: string | null = null;
    if (req.user) {
      const dp = await prisma.donorProfile.findUnique({ where: { userId: req.user.id } });
      donorId = dp?.id ?? null;
    }

    await prisma.eligibilityCheck.create({
      data: {
        donorId,
        age: Number.isNaN(age) ? 0 : age,
        weightOk,
        recentIllness,
        daysSinceLast: daysSince,
        summaryNote,
      },
    });

    res.json({
      preliminaryClear: flags.length === 0,
      flags,
      summaryNote,
      disclaimer:
        "This preliminary questionnaire provides general educational information only and does NOT establish medical eligibility. Qualified medical staff at the blood bank complete all final screening and clearance.",
    });
  })
);

export default router;
