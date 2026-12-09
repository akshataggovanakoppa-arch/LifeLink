import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";
import { locMatches, maskPhone } from "../config";
import { logAudit } from "../services/audit";
import { createNotification } from "../services/notify";
import { BADGE_CATALOG, BloodGroup, haversineKm, isCompatible } from "../../shared/blood";
import { inventoryUpsertSchema } from "../../shared/schemas";

const router = Router();

// Public Blood Bank & Hospital directory + Multi-Layer Map Feed
router.get(
  "/directory",
  asyncHandler(async (req, res) => {
    const bloodGroup = req.query.bloodGroup as BloodGroup | undefined;
    const state = (req.query.state as string | undefined)?.trim().toLowerCase();
    const district = (req.query.district as string | undefined)?.trim().toLowerCase();
    const city = (req.query.city as string | undefined)?.trim().toLowerCase();
    const lat = req.query.lat ? Number(req.query.lat) : 15.3647;
    const lng = req.query.lng ? Number(req.query.lng) : 75.124;

    const banks = await prisma.bloodBank.findMany({
      include: { inventory: true },
      orderBy: { name: "asc" },
    });

    const filteredBanks = banks
      .filter((b) => {
        if (!locMatches(b.state, state)) return false;
        if (!locMatches(b.district, district)) return false;
        if (!locMatches(b.city, city)) return false;
        if (bloodGroup) {
          const hasCompat = b.inventory.some(
            (i) => i.units > 0 && i.expiresAt > new Date() && isCompatible(i.bloodGroup as BloodGroup, bloodGroup)
          );
          if (!hasCompat) return false;
        }
        return true;
      })
      .map((b) => ({
        ...b,
        distanceKm: haversineKm(lat, lng, b.lat, b.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({ bloodBanks: filteredBanks });
  })
);

// 3-Layer Map Feed (Layer 1: privacy-fuzzed Donors, Layer 2: Blood Banks, Layer 3: Hospitals)
router.get(
  "/map-layers",
  asyncHandler(async (req, res) => {
    const bloodGroup = req.query.bloodGroup as BloodGroup | undefined;
    const city = (req.query.city as string | undefined)?.trim().toLowerCase();
    const district = (req.query.district as string | undefined)?.trim().toLowerCase();
    const state = (req.query.state as string | undefined)?.trim().toLowerCase();
    const lat = req.query.lat ? Number(req.query.lat) : 15.3647;
    const lng = req.query.lng ? Number(req.query.lng) : 75.124;
    const maxKm = req.query.maxKm ? Number(req.query.maxKm) : 0;

    const [donors, banks] = await Promise.all([
      prisma.donorProfile.findMany({ where: { emergencyConsent: true, availability: { not: "UNAVAILABLE" } } }),
      prisma.bloodBank.findMany({ include: { inventory: true } }),
    ]);

    const matchesLoc = (item: { city: string; district: string; state: string }) =>
      locMatches(item.city, city) && locMatches(item.district, district) && locMatches(item.state, state);

    const donorLayer = donors
      .filter((d) => matchesLoc(d) && (!bloodGroup || isCompatible(d.bloodGroup as BloodGroup, bloodGroup)))
      .map((d) => ({
        id: d.id,
        layer: "DONOR" as const,
        label: `${d.donorCode} (${d.bloodGroup})`,
        bloodGroup: d.bloodGroup,
        city: d.city,
        district: d.district,
        verified: d.verified,
        maskedPhone: maskPhone(d.phone),
        distanceKm: haversineKm(lat, lng, d.lat, d.lng),
        // Fuzzed coordinates to protect exact home address
        lat: Number((d.lat + ((d.id.charCodeAt(0) % 7) - 3) * 0.005).toFixed(4)),
        lng: Number((d.lng + ((d.id.charCodeAt(1) % 7) - 3) * 0.005).toFixed(4)),
        isDemo: d.isDemo,
      }))
      .filter((d) => maxKm <= 0 || d.distanceKm <= maxKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const bankLayer = banks
      .filter((b) => !b.isHospital && matchesLoc(b))
      .map((b) => ({
        id: b.id,
        layer: "BLOOD_BANK" as const,
        label: b.name,
        address: b.address,
        city: b.city,
        district: b.district,
        verified: b.verified,
        phone: b.phone,
        distanceKm: haversineKm(lat, lng, b.lat, b.lng),
        lat: b.lat,
        lng: b.lng,
        totalUnits: b.inventory.reduce((s, i) => s + i.units, 0),
        inventory: b.inventory,
        isDemo: b.isDemo,
      }))
      .filter((b) => maxKm <= 0 || b.distanceKm <= maxKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    const hospitalLayer = banks
      .filter((b) => b.isHospital && matchesLoc(b))
      .map((b) => ({
        id: b.id,
        layer: "HOSPITAL" as const,
        label: b.name,
        address: b.address,
        city: b.city,
        district: b.district,
        verified: b.verified,
        phone: b.phone,
        distanceKm: haversineKm(lat, lng, b.lat, b.lng),
        lat: b.lat,
        lng: b.lng,
        totalUnits: b.inventory.reduce((s, i) => s + i.units, 0),
        inventory: b.inventory,
        isDemo: b.isDemo,
      }))
      .filter((h) => maxKm <= 0 || h.distanceKm <= maxKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    res.json({ donors: donorLayer, bloodBanks: bankLayer, hospitals: hospitalLayer });
  })
);

// Blood Bank Staff Dashboard Data
router.get(
  "/my-bank",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const bank =
      (await prisma.bloodBank.findUnique({
        where: { userId: req.user!.id },
        include: { inventory: true, donations: { include: { donor: true }, orderBy: { donatedAt: "desc" } } },
      })) ||
      (req.user!.role === "ADMIN"
        ? await prisma.bloodBank.findFirst({
            include: { inventory: true, donations: { include: { donor: true }, orderBy: { donatedAt: "desc" } } },
          })
        : null);

    if (!bank) throw new AppError(404, "No blood bank institution linked to this account.");

    const now = Date.now();
    const lowStockAlerts = bank.inventory.filter((i) => i.units <= 3);
    const expiringAlerts = bank.inventory.filter(
      (i) => i.expiresAt.getTime() - now <= 7 * 86400000
    );
    const emergencyRequests = await prisma.bloodRequest.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
    });

    res.json({ bank, lowStockAlerts, expiringAlerts, emergencyRequests });
  })
);

// Authorized Blood Bank Staff Inventory Update
router.put(
  "/inventory",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const data = inventoryUpsertSchema.parse(req.body);
    const bankId = req.body.bloodBankId as string | undefined;
    const bank = bankId && req.user!.role === "ADMIN"
      ? await prisma.bloodBank.findUnique({ where: { id: bankId } })
      : await prisma.bloodBank.findUnique({ where: { userId: req.user!.id } });

    if (!bank) throw new AppError(404, "Blood bank not found for your account.");

    const item = await prisma.inventoryItem.upsert({
      where: {
        bloodBankId_bloodGroup_component: {
          bloodBankId: bank.id,
          bloodGroup: data.bloodGroup,
          component: data.component,
        },
      },
      create: {
        bloodBankId: bank.id,
        bloodGroup: data.bloodGroup,
        component: data.component,
        units: data.units,
        expiresAt: new Date(data.expiresAt),
      },
      update: {
        units: data.units,
        expiresAt: new Date(data.expiresAt),
      },
    });

    if (data.units <= 3 && bank.userId) {
      await createNotification({
        userId: bank.userId,
        type: "LOW_STOCK",
        title: `Low Stock Alert: ${data.bloodGroup} (${data.component})`,
        message: `${bank.name} has ${data.units} unit(s) remaining.`,
      });
    }

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "UPDATE_INVENTORY",
      targetType: "BLOOD_BANK",
      targetId: bank.id,
      details: `${data.bloodGroup} ${data.component}: ${data.units} units`,
    });

    res.json({ item });
  })
);

// Record a verified donation & auto-award HemoHeroes Badges
router.post(
  "/donations",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const donorCode = String(req.body.donorCode || "").trim();
    const component = String(req.body.component || "Whole Blood");
    const units = Math.max(1, Number(req.body.units || 1));

    const donor = await prisma.donorProfile.findUnique({
      where: { donorCode },
      include: { donations: true },
    });
    if (!donor) throw new AppError(404, `Donor code "${donorCode}" not found.`);

    const bank =
      (await prisma.bloodBank.findUnique({ where: { userId: req.user!.id } })) ||
      (await prisma.bloodBank.findFirst());
    if (!bank) throw new AppError(404, "Blood bank record not found.");

    const record = await prisma.donationRecord.create({
      data: {
        donorId: donor.id,
        bloodBankId: bank.id,
        component,
        units,
        verifiedByStaff: true,
      },
    });

    await prisma.donorProfile.update({
      where: { id: donor.id },
      data: { lastDonationDate: new Date(), verified: true },
    });

    const totalDonations = donor.donations.length + 1;
    const donationBadges = BADGE_CATALOG.filter((b) => b.kind === "donations" && totalDonations >= b.threshold);
    for (const badge of donationBadges) {
      await prisma.achievement.upsert({
        where: { donorId_badgeCode: { donorId: donor.id, badgeCode: badge.code } },
        create: {
          donorId: donor.id,
          badgeCode: badge.code,
          title: badge.title,
          certificateCode: `CERT-${donor.donorCode}-${badge.code.slice(0, 4)}`,
        },
        update: {},
      });
    }

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "RECORD_DONATION",
      targetType: "DONATION",
      targetId: record.id,
      details: `Donor ${donor.donorCode}, total verified donations: ${totalDonations}`,
    });

    res.status(201).json({ record, totalDonations });
  })
);

export default router;
