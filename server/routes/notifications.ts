import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler } from "../middleware/error";
import { requireAuth } from "../middleware/auth";
import { param } from "../config";

const router = Router();

router.get(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const [notifications, prefs] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.user!.id },
        orderBy: { createdAt: "desc" },
        take: 30,
      }),
      prisma.notificationPreference.findUnique({ where: { userId: req.user!.id } }),
    ]);
    res.json({
      notifications,
      preferences: prefs || {
        emergencyAlerts: true,
        statusUpdates: true,
        stockAlerts: true,
        donorReminders: true,
        campAnnouncements: true,
      },
    });
  })
);

router.patch(
  "/:id/read",
  requireAuth,
  asyncHandler(async (req, res) => {
    await prisma.notification.updateMany({
      where: { id: param(req.params.id), userId: req.user!.id },
      data: { read: true },
    });
    res.json({ ok: true });
  })
);

router.put(
  "/preferences",
  requireAuth,
  asyncHandler(async (req, res) => {
    const prefs = await prisma.notificationPreference.upsert({
      where: { userId: req.user!.id },
      create: {
        userId: req.user!.id,
        emergencyAlerts: req.body.emergencyAlerts ?? true,
        statusUpdates: req.body.statusUpdates ?? true,
        stockAlerts: req.body.stockAlerts ?? true,
        donorReminders: req.body.donorReminders ?? true,
        campAnnouncements: req.body.campAnnouncements ?? true,
      },
      update: {
        emergencyAlerts: req.body.emergencyAlerts ?? true,
        statusUpdates: req.body.statusUpdates ?? true,
        stockAlerts: req.body.stockAlerts ?? true,
        donorReminders: req.body.donorReminders ?? true,
        campAnnouncements: req.body.campAnnouncements ?? true,
      },
    });
    res.json({ preferences: prefs });
  })
);

export default router;
