import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { requireAuth, requireRole } from "../middleware/auth";
import { logAudit } from "../services/audit";
import { param } from "../config";

const router = Router();

router.use(requireAuth, requireRole("ADMIN"));

router.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    const [users, bloodBanks, requests, camps, auditLogs] = await Promise.all([
      prisma.user.findMany({
        orderBy: { createdAt: "desc" },
        select: { id: true, email: true, fullName: true, phone: true, role: true, verified: true, status: true, isDemo: true, createdAt: true },
      }),
      prisma.bloodBank.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.bloodRequest.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.camp.findMany({ orderBy: { createdAt: "desc" } }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    ]);

    res.json({ users, bloodBanks, requests, camps, auditLogs });
  })
);

router.patch(
  "/users/:id/status",
  asyncHandler(async (req, res) => {
    const status = String(req.body.status || "");
    if (!["ACTIVE", "FLAGGED", "SUSPENDED"].includes(status)) {
      throw new AppError(400, "Invalid account status.");
    }
    const user = await prisma.user.update({
      where: { id: param(req.params.id) },
      data: { status },
      select: { id: true, email: true, status: true },
    });
    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "ADMIN_SET_USER_STATUS",
      targetType: "USER",
      targetId: user.id,
      details: status,
    });
    res.json({ user });
  })
);

router.patch(
  "/blood-banks/:id/verify",
  asyncHandler(async (req, res) => {
    const verified = Boolean(req.body.verified);
    const bank = await prisma.bloodBank.update({
      where: { id: param(req.params.id) },
      data: { verified },
    });
    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "ADMIN_VERIFY_BLOOD_BANK",
      targetType: "BLOOD_BANK",
      targetId: bank.id,
      details: `verified=${verified}`,
    });
    res.json({ bloodBank: bank });
  })
);

router.patch(
  "/camps/:id/verify",
  asyncHandler(async (req, res) => {
    const verified = Boolean(req.body.verified);
    const camp = await prisma.camp.update({
      where: { id: param(req.params.id) },
      data: { verified },
    });
    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "ADMIN_VERIFY_CAMP",
      targetType: "CAMP",
      targetId: camp.id,
      details: `verified=${verified}`,
    });
    res.json({ camp });
  })
);

export default router;
