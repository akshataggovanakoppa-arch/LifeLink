import { Router } from "express";
import crypto from "crypto";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { optionalAuth, requireAuth, requireRole } from "../middleware/auth";
import { locMatches, param } from "../config";
import { logAudit } from "../services/audit";
import { createNotification } from "../services/notify";
import { BADGE_CATALOG } from "../../shared/blood";
import {
  donationCertToggleSchema,
  donationRecordCreateSchema,
  donationStatusSchema,
  donationVerifySchema,
} from "../../shared/schemas";

const router = Router();

function buildCertificateCodes(recordCode: string, donationDate: string) {
  const year = donationDate.slice(0, 4) || String(new Date().getFullYear());
  const suffix = recordCode.replace(/[^A-Z0-9]/gi, "").slice(-6).toUpperCase();
  const verHex = crypto.randomBytes(3).toString("hex").toUpperCase();
  return {
    certificateId: `CERT-${suffix}-${year}`,
    certificateVerificationId: `VER-LL-${verHex}`,
  };
}

function serializeDonation(
  r: {
    id: string;
    recordCode: string | null;
    donorName: string;
    donorEmail: string | null;
    bloodGroup: string;
    city: string;
    district: string;
    bloodBankName: string;
    component: string;
    units: number;
    donationDate: string;
    donatedAt: Date;
    verificationStatus: string;
    donationStatus: string;
    verifiedBy: string | null;
    verifiedAt: Date | null;
    certificateId: string | null;
    certificateVerificationId: string | null;
    certificateEnabled: boolean;
    isDemo: boolean;
    createdAt: Date;
    donor?: { fullName: string; bloodGroup: string; city: string; district: string } | null;
    bloodBank?: { name: string; city: string; district: string } | null;
  },
  includePrivate = false
) {
  const donorName = r.donorName || r.donor?.fullName || "Registered Donor";
  const bloodGroup = r.bloodGroup || r.donor?.bloodGroup || "O+";
  const city = r.city || r.donor?.city || r.bloodBank?.city || "Hubballi";
  const district = r.district || r.donor?.district || r.bloodBank?.district || "Dharwad";
  const bloodBankName = r.bloodBankName || r.bloodBank?.name || "Verified Blood Bank";
  const donationDate = r.donationDate || r.donatedAt.toISOString().slice(0, 10);

  return {
    id: r.recordCode || r.id,
    dbId: r.id,
    donorName,
    ...(includePrivate ? { donorEmail: r.donorEmail || undefined } : {}),
    bloodGroup,
    city,
    district,
    donationDate,
    bloodBankName,
    component: r.component,
    units: r.units,
    verificationStatus: r.verificationStatus,
    donationStatus: r.donationStatus,
    verifiedBy: r.verifiedBy || undefined,
    verifiedAt: r.verifiedAt ? r.verifiedAt.toISOString() : undefined,
    certificateId: r.certificateId || undefined,
    certificateVerificationId: r.certificateVerificationId || undefined,
    certificateEnabled: r.certificateEnabled,
    isDemo: r.isDemo,
    createdAt: r.createdAt.toISOString(),
  };
}

async function awardDonorAchievements(donorId: string) {
  const completedCount = await prisma.donationRecord.count({
    where: { donorId, verificationStatus: "VERIFIED", donationStatus: "COMPLETED" },
  });
  for (const badge of BADGE_CATALOG) {
    if (badge.kind === "donations" && completedCount >= badge.threshold) {
      await prisma.achievement.upsert({
        where: { donorId_badgeCode: { donorId, badgeCode: badge.code } },
        create: {
          donorId,
          badgeCode: badge.code,
          title: badge.title,
          certificateCode: `CERT-${donorId.slice(-6).toUpperCase()}-${badge.code.slice(0, 3)}`,
        },
        update: {},
      });
    }
  }
}

// Public Donation History (privacy-protected: strictly VERIFIED + COMPLETED records, no personal emails exposed)
router.get(
  "/",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = String(req.query.query || "").trim().toLowerCase();
    const bloodGroup = String(req.query.bloodGroup || "").trim();
    const city = String(req.query.city || "").trim();
    const donationDate = String(req.query.donationDate || "").trim();
    const mine = req.query.mine === "true";

    const allVerified = await prisma.donationRecord.findMany({
      where: {
        verificationStatus: "VERIFIED",
        donationStatus: "COMPLETED",
        recordCode: { not: null },
      },
      include: {
        donor: { select: { fullName: true, bloodGroup: true, city: true, district: true } },
        bloodBank: { select: { name: true, city: true, district: true } },
      },
      orderBy: [{ donationDate: "desc" }, { createdAt: "desc" }],
    });

    const userEmail = req.user?.email.toLowerCase();
    const userName = req.user?.fullName.toLowerCase();

    const filtered = allVerified
      .filter((r) => {
        const dName = (r.donorName || r.donor?.fullName || "").toLowerCase();
        const bName = (r.bloodBankName || r.bloodBank?.name || "").toLowerCase();
        const code = (r.recordCode || r.id).toLowerCase();
        const rCity = r.city || r.donor?.city || "";
        const rDist = r.district || r.donor?.district || "";
        const rDate = r.donationDate || r.donatedAt.toISOString().slice(0, 10);

        if (query && !dName.includes(query) && !bName.includes(query) && !code.includes(query)) return false;
        if (bloodGroup && (r.bloodGroup || r.donor?.bloodGroup) !== bloodGroup) return false;
        if (city && !locMatches(rCity, city) && !locMatches(rDist, city)) return false;
        if (donationDate && rDate !== donationDate) return false;
        if (mine && req.user) {
          const emailMatch = userEmail && r.donorEmail?.toLowerCase() === userEmail;
          const nameMatch = userName && dName === userName;
          if (!emailMatch && !nameMatch) return false;
        }
        return true;
      })
      .map((r) => serializeDonation(r, false));

    let myPending: ReturnType<typeof serializeDonation>[] = [];
    if (req.user) {
      const pendingRows = await prisma.donationRecord.findMany({
        where: {
          OR: [
            { donorEmail: req.user.email.toLowerCase() },
            { donorName: { equals: req.user.fullName } },
          ],
          NOT: {
            AND: [{ verificationStatus: "VERIFIED" }, { donationStatus: "COMPLETED" }],
          },
        },
        include: {
          donor: { select: { fullName: true, bloodGroup: true, city: true, district: true } },
          bloodBank: { select: { name: true, city: true, district: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      myPending = pendingRows.map((r) => serializeDonation(r, true));
    }

    res.json({
      records: filtered,
      totalVerifiedCount: allVerified.length,
      myPending,
    });
  })
);

// Public Certificate Verification Lookup (by Certificate ID, Verification ID, or Record ID)
router.get(
  "/verify/:code",
  asyncHandler(async (req, res) => {
    const code = param(req.params.code).trim();
    if (!code) throw new AppError(400, "Certificate ID or Verification ID is required.");

    const record = await prisma.donationRecord.findFirst({
      where: {
        OR: [{ certificateId: code }, { certificateVerificationId: code }, { recordCode: code }, { id: code }],
        verificationStatus: "VERIFIED",
        donationStatus: "COMPLETED",
        certificateEnabled: true,
      },
      include: {
        donor: { select: { fullName: true, bloodGroup: true, city: true, district: true } },
        bloodBank: { select: { name: true, city: true, district: true } },
      },
    });

    if (!record) {
      throw new AppError(404, "No verified active certificate matches that ID.");
    }

    res.json({ record: serializeDonation(record, false) });
  })
);

// Management list for authorized Blood Bank & Admin staff
router.get(
  "/manage",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (_req, res) => {
    const rows = await prisma.donationRecord.findMany({
      include: {
        donor: { select: { fullName: true, bloodGroup: true, city: true, district: true } },
        bloodBank: { select: { name: true, city: true, district: true } },
      },
      orderBy: [{ createdAt: "desc" }],
    });

    res.json({ records: rows.map((r) => serializeDonation(r, true)) });
  })
);

// Create a donation record (Blood Bank / Admin staff)
router.post(
  "/",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const data = donationRecordCreateSchema.parse(req.body);
    const verificationStatus = data.verificationStatus;
    const donationStatus = data.donationStatus || (verificationStatus === "VERIFIED" ? "COMPLETED" : "PENDING");
    const issueCert = verificationStatus === "VERIFIED" && donationStatus === "COMPLETED";

    const count = await prisma.donationRecord.count();
    const recordCode = `LL-HIST-${1001 + count}-${crypto.randomInt(10, 99)}`;
    const certCodes = issueCert ? buildCertificateCodes(recordCode, data.donationDate) : {};

    const cleanEmail = data.donorEmail ? data.donorEmail.toLowerCase() : null;
    const linkedDonor = cleanEmail
      ? await prisma.donorProfile.findFirst({ where: { user: { email: cleanEmail } } })
      : null;
    const linkedBank = await prisma.bloodBank.findFirst({
      where: {
        OR: [{ userId: req.user!.id }, { name: { contains: data.bloodBankName.split(" ")[0] } }],
      },
    });

    const created = await prisma.donationRecord.create({
      data: {
        recordCode,
        donorId: linkedDonor?.id ?? null,
        donorName: data.donorName,
        donorEmail: cleanEmail,
        bloodGroup: data.bloodGroup,
        city: data.city,
        district: data.district,
        bloodBankId: linkedBank?.id ?? null,
        bloodBankName: data.bloodBankName,
        component: data.component,
        units: data.units,
        donationDate: data.donationDate,
        donatedAt: new Date(`${data.donationDate}T10:00:00Z`),
        verificationStatus,
        donationStatus,
        verifiedBy: verificationStatus === "VERIFIED" ? req.user!.fullName : null,
        verifiedAt: verificationStatus === "VERIFIED" ? new Date() : null,
        verifiedByStaff: verificationStatus === "VERIFIED",
        certificateEnabled: issueCert,
        ...certCodes,
      },
    });

    if (linkedDonor && issueCert) {
      await prisma.donorProfile.update({
        where: { id: linkedDonor.id },
        data: { lastDonationDate: new Date(`${data.donationDate}T10:00:00Z`) },
      });
      await awardDonorAchievements(linkedDonor.id);
      await createNotification({
        userId: linkedDonor.userId,
        type: "REMINDER",
        title: "Donation Verified & Certificate Ready",
        message: `Your donation (${recordCode}) at ${data.bloodBankName} is verified. Download your certificate from Donation History.`,
      });
    }

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "CREATE_DONATION_RECORD",
      targetType: "DONATION_RECORD",
      targetId: created.id,
      details: `${recordCode}: ${data.donorName} (${data.bloodGroup}) - ${verificationStatus}/${donationStatus}`,
    });

    res.status(201).json({ record: serializeDonation(created, true) });
  })
);

async function findRecordByParamId(idOrCode: string) {
  const row = await prisma.donationRecord.findFirst({
    where: { OR: [{ id: idOrCode }, { recordCode: idOrCode }] },
  });
  if (!row) throw new AppError(404, "Donation record not found.");
  return row;
}

router.patch(
  "/:id/verify",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const existing = await findRecordByParamId(param(req.params.id));
    const { decision } = donationVerifySchema.parse(req.body);

    const isVerified = decision === "VERIFIED";
    const code = existing.recordCode || existing.id;
    const dDate = existing.donationDate || existing.donatedAt.toISOString().slice(0, 10);
    const certCodes =
      isVerified && (!existing.certificateId || !existing.certificateVerificationId)
        ? buildCertificateCodes(code, dDate)
        : {};

    const updated = await prisma.donationRecord.update({
      where: { id: existing.id },
      data: {
        verificationStatus: decision,
        donationStatus: isVerified ? "COMPLETED" : existing.donationStatus,
        verifiedBy: req.user!.fullName,
        verifiedAt: new Date(),
        verifiedByStaff: isVerified,
        certificateEnabled: isVerified,
        ...certCodes,
      },
    });

    if (isVerified && updated.donorId) {
      await awardDonorAchievements(updated.donorId);
    }

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "VERIFY_DONATION_RECORD",
      targetType: "DONATION_RECORD",
      targetId: updated.id,
      details: `${code} -> ${decision}`,
    });

    res.json({ record: serializeDonation(updated, true) });
  })
);

router.patch(
  "/:id/status",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const existing = await findRecordByParamId(param(req.params.id));
    const { donationStatus } = donationStatusSchema.parse(req.body);
    const isReady = existing.verificationStatus === "VERIFIED" && donationStatus === "COMPLETED";
    const code = existing.recordCode || existing.id;
    const dDate = existing.donationDate || existing.donatedAt.toISOString().slice(0, 10);
    const certCodes =
      isReady && (!existing.certificateId || !existing.certificateVerificationId)
        ? buildCertificateCodes(code, dDate)
        : {};

    const updated = await prisma.donationRecord.update({
      where: { id: existing.id },
      data: {
        donationStatus,
        certificateEnabled: isReady ? existing.certificateEnabled : false,
        ...certCodes,
      },
    });

    res.json({ record: serializeDonation(updated, true) });
  })
);

router.patch(
  "/:id/certificate",
  requireAuth,
  requireRole("BLOOD_BANK", "ADMIN"),
  asyncHandler(async (req, res) => {
    const existing = await findRecordByParamId(param(req.params.id));
    const { enabled } = donationCertToggleSchema.parse(req.body);
    if (enabled && (existing.verificationStatus !== "VERIFIED" || existing.donationStatus !== "COMPLETED")) {
      throw new AppError(400, "Certificate can only be enabled for verified, completed donations.");
    }
    const code = existing.recordCode || existing.id;
    const dDate = existing.donationDate || existing.donatedAt.toISOString().slice(0, 10);
    const certCodes =
      enabled && (!existing.certificateId || !existing.certificateVerificationId)
        ? buildCertificateCodes(code, dDate)
        : {};

    const updated = await prisma.donationRecord.update({
      where: { id: existing.id },
      data: {
        certificateEnabled: enabled,
        ...certCodes,
      },
    });

    res.json({ record: serializeDonation(updated, true) });
  })
);

export default router;
