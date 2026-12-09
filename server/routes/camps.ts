import { Router } from "express";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { optionalAuth, requireAuth } from "../middleware/auth";
import { param, resolveCityCoords } from "../config";
import { campCreateSchema } from "../../shared/schemas";
import { logAudit } from "../services/audit";

const router = Router();

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const city = (req.query.city as string | undefined)?.trim().toLowerCase();
    const camps = await prisma.camp.findMany({
      include: { _count: { select: { registrations: true } } },
      orderBy: { startAt: "asc" },
    });
    const filtered = city
      ? camps.filter((c) => c.city.toLowerCase().includes(city) || c.district.toLowerCase().includes(city))
      : camps;
    res.json({ camps: filtered });
  })
);

router.post(
  "/",
  requireAuth,
  asyncHandler(async (req, res) => {
    const data = campCreateSchema.parse(req.body);
    const coords = resolveCityCoords(data.city);
    const camp = await prisma.camp.create({
      data: {
        ...data,
        lat: coords.lat,
        lng: coords.lng,
        startAt: new Date(data.startAt),
        endAt: new Date(data.endAt),
        verified: req.user!.role === "ADMIN" || req.user!.role === "BLOOD_BANK",
      },
    });

    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "CREATE_CAMP",
      targetType: "CAMP",
      targetId: camp.id,
      details: camp.title,
    });

    res.status(201).json({ camp });
  })
);

router.post(
  "/:id/register",
  optionalAuth,
  asyncHandler(async (req, res) => {
    const camp = await prisma.camp.findUnique({ where: { id: param(req.params.id) } });
    if (!camp) throw new AppError(404, "Donation camp not found.");

    const name = String(req.body.name || req.user?.fullName || "").trim();
    const phone = String(req.body.phone || "").trim();
    const role = req.body.role === "VOLUNTEER" ? "VOLUNTEER" : "DONOR";

    if (name.length < 2 || phone.length < 7) {
      throw new AppError(400, "Valid name and mobile number are required to register for a camp.");
    }

    const registration = await prisma.campRegistration.create({
      data: {
        campId: camp.id,
        userId: req.user?.id ?? null,
        name,
        phone,
        role,
      },
    });

    if (role === "VOLUNTEER" && req.user) {
      const dp = await prisma.donorProfile.findUnique({ where: { userId: req.user.id } });
      if (dp) {
        await prisma.achievement.upsert({
          where: { donorId_badgeCode: { donorId: dp.id, badgeCode: "VOLUNTEER_STAR" } },
          create: {
            donorId: dp.id,
            badgeCode: "VOLUNTEER_STAR",
            title: "Volunteer Star",
            certificateCode: `CERT-${dp.donorCode}-VOL`,
          },
          update: {},
        });
      }
    }

    res.status(201).json({ registration });
  })
);

export default router;
