import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { prisma } from "../db";
import { asyncHandler, AppError } from "../middleware/error";
import { requireAuth, signToken } from "../middleware/auth";
import { logAudit } from "../services/audit";
import { sendOtpEmail, validateEmailWithDisify } from "../services/mail";
import { config, resolveCityCoords } from "../config";
import { calculateAgeFromDob, UserRole } from "../../shared/blood";
import {
  forgotPasswordSchema,
  loginSchema,
  otpVerifySchema,
  registerSchema,
  resetPasswordSchema,
} from "../../shared/schemas";

const router = Router();

async function issueOtp(email: string, purpose: "VERIFY" | "RESET") {
  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = await bcrypt.hash(code, 8);
  await prisma.otpToken.create({
    data: {
      email,
      codeHash,
      purpose,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    },
  });
  return code;
}

router.post(
  "/register",
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body);
    const emailCheck = await validateEmailWithDisify(data.email);
    if (!emailCheck.valid) {
      throw new AppError(400, emailCheck.reason || "Please provide a valid, non-disposable email address.");
    }
    const existing = await prisma.user.findUnique({ where: { email: data.email } });
    if (existing) {
      throw new AppError(409, "An account with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await prisma.user.create({
      data: {
        email: data.email,
        phone: data.phone,
        fullName: data.fullName,
        passwordHash,
        role: data.role,
        verified: false,
      },
    });

    if (data.role === "DONOR" && data.dob && data.bloodGroup) {
      const age = calculateAgeFromDob(data.dob);
      if (age < 18) {
        throw new AppError(400, "Donors must be at least 18 years old.");
      }
      const coords = resolveCityCoords(data.city || "Hubballi");
      await prisma.donorProfile.create({
        data: {
          userId: user.id,
          donorCode: "LL-" + crypto.randomBytes(3).toString("hex").toUpperCase(),
          fullName: data.fullName,
          dob: new Date(data.dob),
          age,
          bloodGroup: data.bloodGroup,
          phone: data.phone,
          state: data.state || "Karnataka",
          district: data.district || "Dharwad",
          city: data.city || "Hubballi",
          lat: coords.lat,
          lng: coords.lng,
          availability: "AVAILABLE",
          emergencyConsent: true,
        },
      });
    }

    if (data.role === "BLOOD_BANK" && data.organizationName) {
      const coords = resolveCityCoords(data.city || "Hubballi");
      await prisma.bloodBank.create({
        data: {
          userId: user.id,
          name: data.organizationName,
          licenseNo: data.licenseNo || `LIC-${Date.now()}`,
          isHospital: Boolean(data.isHospital),
          verified: false,
          state: data.state || "Karnataka",
          district: data.district || "Dharwad",
          city: data.city || "Hubballi",
          address: `${data.city || "City"}, ${data.state || "India"}`,
          phone: data.phone,
          lat: coords.lat,
          lng: coords.lng,
        },
      });
    }

    const otpCode = await issueOtp(user.email, "VERIFY");
    const mailResult = await sendOtpEmail({
      to: user.email,
      code: otpCode,
      purpose: "VERIFY",
      fullName: user.fullName,
    });
    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: "REGISTER_USER",
      targetType: "USER",
      targetId: user.id,
      details: `Role: ${user.role}`,
    });

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      fullName: user.fullName,
    });

    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role, verified: user.verified, phone: user.phone },
      otpDelivery: mailResult.provider,
      ...(config.allowDevOtpPreview ? { devOtpPreview: otpCode } : {}),
      message: mailResult.sent
        ? "Registered successfully. We sent a 6-digit verification OTP to your email."
        : "Registered successfully. Please verify your email OTP.",
    });
  })
);

router.post(
  "/verify-otp",
  asyncHandler(async (req, res) => {
    const { email, code } = otpVerifySchema.parse(req.body);
    const tokenRecord = await prisma.otpToken.findFirst({
      where: { email, purpose: "VERIFY", used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!tokenRecord || !(await bcrypt.compare(code, tokenRecord.codeHash))) {
      throw new AppError(400, "Invalid or expired OTP code.");
    }

    await prisma.otpToken.update({ where: { id: tokenRecord.id }, data: { used: true } });
    const user = await prisma.user.update({
      where: { email },
      data: { verified: true },
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: "VERIFY_EMAIL_OTP",
      targetType: "USER",
      targetId: user.id,
    });

    res.json({ verified: true, message: "Email verified successfully." });
  })
);

router.post(
  "/resend-otp",
  asyncHandler(async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) throw new AppError(404, "Account not found.");
    const otpCode = await issueOtp(email, "VERIFY");
    const mailResult = await sendOtpEmail({
      to: email,
      code: otpCode,
      purpose: "VERIFY",
      fullName: user.fullName,
    });
    res.json({
      otpDelivery: mailResult.provider,
      ...(config.allowDevOtpPreview ? { devOtpPreview: otpCode } : {}),
      message: mailResult.sent ? "Verification OTP sent to your email." : "Verification OTP sent.",
    });
  })
);

router.post(
  "/login",
  asyncHandler(async (req, res) => {
    const { email, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError(401, "Invalid email or password.");
    }
    if (user.status === "SUSPENDED") {
      throw new AppError(403, "This account has been suspended by an administrator.");
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      role: user.role as UserRole,
      fullName: user.fullName,
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: "LOGIN",
      targetType: "USER",
      targetId: user.id,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        verified: user.verified,
        isDemo: user.isDemo,
      },
    });
  })
);

router.post(
  "/forgot-password",
  asyncHandler(async (req, res) => {
    const { email } = forgotPasswordSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.json({ message: "If an account exists, a reset OTP has been issued." });
    }
    const otpCode = await issueOtp(email, "RESET");
    const mailResult = await sendOtpEmail({
      to: email,
      code: otpCode,
      purpose: "RESET",
      fullName: user.fullName,
    });
    res.json({
      otpDelivery: mailResult.provider,
      ...(config.allowDevOtpPreview ? { devOtpPreview: otpCode } : {}),
      message: mailResult.sent ? "Password reset OTP sent to your email." : "Password reset OTP generated.",
    });
  })
);

router.post(
  "/reset-password",
  asyncHandler(async (req, res) => {
    const { email, code, newPassword } = resetPasswordSchema.parse(req.body);
    const tokenRecord = await prisma.otpToken.findFirst({
      where: { email, purpose: "RESET", used: false, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
    });
    if (!tokenRecord || !(await bcrypt.compare(code, tokenRecord.codeHash))) {
      throw new AppError(400, "Invalid or expired reset OTP.");
    }

    await prisma.otpToken.update({ where: { id: tokenRecord.id }, data: { used: true } });
    const passwordHash = await bcrypt.hash(newPassword, 10);
    const user = await prisma.user.update({
      where: { email },
      data: { passwordHash },
    });

    await logAudit({
      actorId: user.id,
      actorEmail: user.email,
      action: "RESET_PASSWORD",
      targetType: "USER",
      targetId: user.id,
    });

    res.json({ message: "Password updated successfully. You may now log in." });
  })
);

router.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { donorProfile: true, bloodBank: true },
    });
    if (!user) throw new AppError(404, "User not found.");
    const { passwordHash: _, ...safeUser } = user;
    res.json({ user: safeUser });
  })
);

router.patch(
  "/profile",
  requireAuth,
  asyncHandler(async (req, res) => {
    const fullName = typeof req.body.fullName === "string" ? req.body.fullName.trim() : undefined;
    const phone = typeof req.body.phone === "string" ? req.body.phone.trim() : undefined;
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: {
        ...(fullName ? { fullName } : {}),
        ...(phone ? { phone } : {}),
      },
    });
    const { passwordHash: _, ...safeUser } = updated;
    res.json({ user: safeUser });
  })
);

router.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    await logAudit({
      actorId: req.user!.id,
      actorEmail: req.user!.email,
      action: "LOGOUT",
      targetType: "USER",
      targetId: req.user!.id,
    });
    res.json({ message: "Logged out." });
  })
);

export default router;
