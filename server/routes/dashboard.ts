import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler } from "../middleware/error";
import { BLOOD_GROUPS } from "../../shared/blood";

const router = Router();

router.get(
  "/",
  asyncHandler(async (_req, res) => {
    const [
      totalDonors,
      availableDonors,
      activeRequests,
      fulfilledRequests,
      verifiedBloodBanks,
      inventory,
      recentRequests,
      recentCamps,
    ] = await Promise.all([
      prisma.donorProfile.count(),
      prisma.donorProfile.count({ where: { availability: { not: "UNAVAILABLE" }, emergencyConsent: true } }),
      prisma.bloodRequest.count({ where: { status: { notIn: ["FULFILLED", "CLOSED"] } } }),
      prisma.bloodRequest.count({ where: { status: { in: ["FULFILLED", "CLOSED"] } } }),
      prisma.bloodBank.count({ where: { verified: true } }),
      prisma.inventoryItem.findMany(),
      prisma.bloodRequest.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        select: {
          id: true,
          requestCode: true,
          bloodGroup: true,
          component: true,
          units: true,
          city: true,
          priority: true,
          status: true,
          isDemo: true,
          createdAt: true,
        },
      }),
      prisma.camp.findMany({
        orderBy: { startAt: "asc" },
        take: 3,
        select: { id: true, title: true, city: true, startAt: true, organizerName: true, isDemo: true },
      }),
    ]);

    const bloodGroupStats = BLOOD_GROUPS.map((bg) => {
      const units = inventory
        .filter((i) => i.bloodGroup === bg && i.expiresAt > new Date())
        .reduce((sum, i) => sum + i.units, 0);
      return { bloodGroup: bg, units };
    });

    res.json({
      stats: {
        totalDonors,
        availableDonors,
        activeRequests,
        fulfilledRequests,
        verifiedBloodBanks,
      },
      bloodGroupStats,
      recentActivities: recentRequests.map((r) => ({
        id: r.id,
        title: `${r.requestCode}: ${r.units}u ${r.bloodGroup} (${r.city})`,
        status: r.status,
        priority: r.priority,
        isDemo: r.isDemo,
        createdAt: r.createdAt,
      })),
      upcomingCamps: recentCamps,
    });
  })
);

export default router;
