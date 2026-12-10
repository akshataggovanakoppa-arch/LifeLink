import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { param, resolveCityCoords } from "../config";
import { logAudit } from "../services/audit";
import { createNotification } from "../services/notify";
import { findSmartMatches } from "../services/matching";
import {
  BloodGroup,
  MIN_DONATION_INTERVAL_DAYS,
  daysSinceDate,
  haversineKm,
  isCompatible,
} from "../../shared/blood";
import {
  donorCircleRespondSchema,
  emergencyRequestSchema,
  stageUpdateSchema,
} from "../../shared/schemas";

const router = Router();

router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const mine = req.query.mine === "true";
    const requests = await prisma.bloodRequest.findMany({
      where: mine && req.user ? { requesterId: req.user.id } : undefined,
      include: {
        stageHistory: { orderBy: { createdAt: "asc" } },
        circleAlerts: {
          include: {
            donor: {
              select: { id: true, donorCode: true, fullName: true, bloodGroup: true, city: true, verified: true },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    res.json({ requests });
  })
);

router.get(
  "/:id",
  asyncHandler(async (req, res) => {
    const id = param(req.params.id);
    const request = await prisma.bloodRequest.findFirst({
      where: { OR: [{ id }, { requestCode: id }] },
      include: {
        stageHistory: { orderBy: { createdAt: "asc" } },
        circleAlerts: {
          include: {
            donor: {
              select: { id: true, donorCode: true, fullName: true, bloodGroup: true, city: true, district: true, verified: true },
            },
          },
        },
      },
    });
    if (!request) throw new AppError(404, "Emergency request not found.");

    const matches = await findSmartMatches({
      bloodGroup: request.bloodGroup as BloodGroup,
      component: request.component,
      lat: request.lat,
      lng: request.lng,
    });

    res.json({ request, matching: matches });
  })
);

router.post(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const data = emergencyRequestSchema.parse(req.body);
    const coords = resolveCityCoords(data.city, data.lat, data.lng);
    const requestCode = "LL-REQ-" + crypto.randomInt(100, 999) + crypto.randomBytes(1).toString("hex").toUpperCase();

    const created = await prisma.bloodRequest.create({
      data: {
        requestCode,
        requesterId: req.user?.id ?? null,
        patientRef: data.patientRef,
        bloodGroup: data.bloodGroup,
        component: data.component,
        units: data.units,
        hospitalName: data.hospitalName,
        hospitalAddress: data.hospitalAddress,
        city: data.city,
        district: data.district,
        state: data.state,
        lat: coords.lat,
        lng: coords.lng,
        priority: data.priority,
        requiredBy: new Date(data.requiredBy),
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        notes: data.notes ?? null,
        radiusKm: data.radiusKm,
        notifyLimit: data.notifyLimit,
        status: "VERIFICATION_PENDING",
        stageHistory: {
          create: [
            { stage: "SUBMITTED", note: "Emergency request submitted", actorName: data.contactName },
            { stage: "VERIFICATION_PENDING", note: "Queued for verification & donor circle matching", actorName: "LifeLink System" },
          ],
        },
      },
      include: { stageHistory: true },
    });

    // Identify Smart Matches immediately for preview & backup finder
    const matching = await findSmartMatches({
      bloodGroup: created.bloodGroup as BloodGroup,
      component: created.component,
      lat: created.lat,
      lng: created.lng,
    });

    await logAudit({
      actorId: req.user?.id ?? null,
      actorEmail: req.user?.email ?? null,
      action: "CREATE_EMERGENCY_REQUEST",
      targetType: "BLOOD_REQUEST",
      targetId: created.id,
      details: `${created.requestCode}: ${created.units}u ${created.bloodGroup} at ${created.hospitalName}`,
    });

    res.status(201).json({ request: created, matching });
  })
);

// Verify Request & Trigger Smart Emergency Donor Circle
router.post(
  "/:id/trigger-circle",
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({ where: { id: param(req.params.id) } });
    if (!request) throw new AppError(404, "Request not found.");
    const isStaff = req.user!.role === "ADMIN" || req.user!.role === "BLOOD_BANK";
    if (!isStaff && request.requesterId !== req.user!.id) {
      throw new AppError(403, "Only the requester or authorized blood bank/admin staff can trigger the Donor Circle.");
    }

    const radiusKm = req.body.radiusKm ? Number(req.body.radiusKm) : request.radiusKm;
    const notifyLimit = req.body.notifyLimit ? Number(req.body.notifyLimit) : request.notifyLimit;

    // 1-4: Identify consented, available, interval-eligible compatible donors within radius
    const candidates = await prisma.donorProfile.findMany({
      where: { emergencyConsent: true, availability: { not: "UNAVAILABLE" } },
    });

    const eligibleWithinRadius = candidates
      .filter((d) => {
        if (!isCompatible(d.bloodGroup as BloodGroup, request.bloodGroup as BloodGroup)) return false;
        const days = daysSinceDate(d.lastDonationDate?.toISOString());
        if (days !== null && days < MIN_DONATION_INTERVAL_DAYS) return false;
        return haversineKm(request.lat, request.lng, d.lat, d.lng) <= radiusKm;
      })
      .map((d) => ({
        donor: d,
        distanceKm: haversineKm(request.lat, request.lng, d.lat, d.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, notifyLimit);

    for (const item of eligibleWithinRadius) {
      await prisma.donorCircleAlert.upsert({
        where: { requestId_donorId: { requestId: request.id, donorId: item.donor.id } },
        create: {
          requestId: request.id,
          donorId: item.donor.id,
          distanceKm: item.distanceKm,
          response: "PENDING",
        },
        update: { distanceKm: item.distanceKm },
      });

      await createNotification({
        userId: item.donor.userId,
        type: "EMERGENCY",
        title: `Emergency Circle Alert: ${request.bloodGroup} needed`,
        message: `${request.hospitalName} (${request.city}) needs ${request.units}u ${request.bloodGroup} (${request.component}). Please respond in Donor Circle.`,
      });
    }

    const nextStage = eligibleWithinRadius.length > 0 ? "SOURCE_IDENTIFIED" : "VERIFIED";
    const updated = await prisma.bloodRequest.update({
      where: { id: request.id },
      data: {
        status: nextStage,
        verifiedAt: request.verifiedAt ?? new Date(),
        radiusKm,
        notifyLimit,
        stageHistory: {
          create: [
            ...(!request.verifiedAt
              ? [{ stage: "VERIFIED", note: "Request verified", actorName: req.user!.fullName }]
              : []),
            {
              stage: nextStage,
              note: `Smart Emergency Donor Circle notified ${eligibleWithinRadius.length} compatible donor(s) within ${radiusKm} km`,
              actorName: req.user!.fullName,
            },
          ],
        },
      },
      include: {
        stageHistory: { orderBy: { createdAt: "asc" } },
        circleAlerts: { include: { donor: true } },
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "TRIGGER_DONOR_CIRCLE",
      targetType: "BLOOD_REQUEST",
      targetId: request.id,
      details: `Notified ${eligibleWithinRadius.length} donors within ${radiusKm}km`,
    });

    res.json({ request: updated, notifiedCount: eligibleWithinRadius.length });
  })
);

// Update 7-stage Rescue Tracker
router.patch(
  "/:id/stage",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { stage, note } = stageUpdateSchema.parse(req.body);
    const request = await prisma.bloodRequest.findUnique({ where: { id: param(req.params.id) } });
    if (!request) throw new AppError(404, "Request not found.");
    const isStaff = req.user!.role === "ADMIN" || req.user!.role === "BLOOD_BANK";
    if (!isStaff && request.requesterId !== req.user!.id) {
      throw new AppError(403, "Only the requester or authorized blood bank/admin staff can update request stages.");
    }

    const updated = await prisma.bloodRequest.update({
      where: { id: request.id },
      data: {
        status: stage,
        ...(stage === "VERIFIED" && !request.verifiedAt ? { verifiedAt: new Date() } : {}),
        stageHistory: {
          create: {
            stage,
            note: note || `Stage updated to ${stage}`,
            actorName: req.user!.fullName,
          },
        },
      },
      include: { stageHistory: { orderBy: { createdAt: "asc" } } },
    });

    if (request.requesterId) {
      await createNotification({
        userId: request.requesterId,
        type: "REQUEST_STATUS",
        title: `Request ${request.requestCode}: ${stage}`,
        message: note || `Your emergency request moved to stage ${stage}.`,
      });
    }

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "UPDATE_REQUEST_STAGE",
      targetType: "BLOOD_REQUEST",
      targetId: request.id,
      details: stage,
    });

    res.json({ request: updated });
  })
);

// Emergency Backup Finder (exclude failed/unavailable sources without duplicating request)
router.get(
  "/:id/backups",
  asyncHandler(async (req, res) => {
    const request = await prisma.bloodRequest.findUnique({ where: { id: param(req.params.id) } });
    if (!request) throw new AppError(404, "Request not found.");
    const excludeBankIds = req.query.excludeBankId ? String(req.query.excludeBankId).split(",") : [];
    const excludeDonorIds = req.query.excludeDonorId ? String(req.query.excludeDonorId).split(",") : [];

    const matching = await findSmartMatches({
      bloodGroup: request.bloodGroup as BloodGroup,
      component: request.component,
      lat: request.lat,
      lng: request.lng,
      excludeBankIds,
      excludeDonorIds,
    });

    res.json(matching);
  })
);

// Donor Circle Alerts for the logged-in donor
router.get(
  "/circle/my-alerts",
  requireAuth,
  asyncHandler(async (req, res) => {
    const donor = await prisma.donorProfile.findUnique({ where: { userId: req.user!.id } });
    if (!donor) return res.json({ alerts: [] });

    const alerts = await prisma.donorCircleAlert.findMany({
      where: { donorId: donor.id },
      include: { request: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ alerts });
  })
);

// Donor responds to a Donor Circle Alert
router.post(
  "/circle/:alertId/respond",
  requireAuth,
  asyncHandler(async (req, res) => {
    const { response, note } = donorCircleRespondSchema.parse(req.body);
    const donor = await prisma.donorProfile.findUnique({ where: { userId: req.user!.id } });
    if (!donor) throw new AppError(403, "Only registered donors can respond to donor circle alerts.");

    const alert = await prisma.donorCircleAlert.findUnique({
      where: { id: param(req.params.alertId) },
      include: { request: true },
    });
    if (!alert || alert.donorId !== donor.id) {
      throw new AppError(404, "Alert not found for this donor.");
    }

    const updated = await prisma.donorCircleAlert.update({
      where: { id: alert.id },
      data: {
        response,
        note: note ?? null,
        respondedAt: new Date(),
      },
    });

    if (alert.request.requesterId) {
      await createNotification({
        userId: alert.request.requesterId,
        type: "EMERGENCY",
        title: `Donor Circle Response: ${response}`,
        message: `Donor ${donor.donorCode} (${donor.bloodGroup}) responded "${response}" for ${alert.request.requestCode}.`,
      });
    }

    res.json({ alert: updated });
  })
);

export default router;
