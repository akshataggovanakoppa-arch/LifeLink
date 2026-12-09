import { z } from "zod";
import {
  BLOOD_COMPONENTS,
  BLOOD_GROUPS,
  DONOR_CIRCLE_RESPONSES,
  REQUEST_STAGES,
  USER_ROLES,
  calculateAgeFromDob,
} from "./blood";

export const registerSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(8, "Password must be at least 8 characters"),
  fullName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(20),
  role: z.enum(USER_ROLES).default("SEEKER"),
  // Required for donors (18+ enforced)
  dob: z.string().optional(),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  state: z.string().trim().optional(),
  district: z.string().trim().optional(),
  city: z.string().trim().optional(),
  // Required for blood bank / hospital accounts
  organizationName: z.string().trim().optional(),
  licenseNo: z.string().trim().optional(),
  isHospital: z.boolean().optional(),
}).superRefine((data, ctx) => {
  if (data.role === "DONOR") {
    if (!data.dob) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Date of birth is required for donors" });
    } else if (calculateAgeFromDob(data.dob) < 18) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["dob"], message: "Donors must be at least 18 years old" });
    }
    if (!data.bloodGroup) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["bloodGroup"], message: "Blood group is required for donors" });
    }
  }
  if (data.role === "BLOOD_BANK" && !data.organizationName) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["organizationName"], message: "Blood bank or hospital name is required" });
  }
});

export const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1),
});

export const otpVerifySchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  code: z.string().trim().length(6),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
});

export const resetPasswordSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  code: z.string().trim().length(6),
  newPassword: z.string().min(8),
});

export const donorProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  dob: z.string().refine((val) => calculateAgeFromDob(val) >= 18, {
    message: "Only individuals aged 18 or above may register as active donors.",
  }),
  bloodGroup: z.enum(BLOOD_GROUPS),
  gender: z.enum(["female", "male", "other", "none"]).default("none"),
  heightCm: z.coerce.number().int().min(100, "Height must be between 100 and 250 cm").max(250),
  weightKg: z.coerce.number().int().min(30, "Weight must be between 30 and 250 kg").max(250),
  diseases: z.string().trim().max(500).default("None"),
  phone: z.string().trim().min(7).max(20),
  email: z.string().trim().email().toLowerCase().optional(),
  state: z.string().trim().min(2),
  district: z.string().trim().min(2),
  city: z.string().trim().min(2),
  locationArea: z.string().trim().max(160).optional(),
  lastDonationDate: z.string().optional().nullable(),
  donationHistory: z.string().max(1000).optional(),
  availability: z.enum(["AVAILABLE", "WEEKDAYS", "WEEKENDS", "EMERGENCIES", "UNAVAILABLE"]).default("AVAILABLE"),
  emergencyConsent: z.boolean().refine((v) => v === true, {
    message: "Consent to receive emergency notifications is required.",
  }),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

export const emergencyRequestSchema = z.object({
  patientRef: z.string().trim().min(2).max(120),
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS).default("Whole Blood"),
  units: z.coerce.number().int().min(1).max(20),
  hospitalName: z.string().trim().min(2).max(160),
  hospitalAddress: z.string().trim().min(3).max(240),
  city: z.string().trim().min(2),
  district: z.string().trim().min(2),
  state: z.string().trim().default("Karnataka"),
  priority: z.enum(["CRITICAL", "HIGH", "PLANNED"]).default("CRITICAL"),
  requiredBy: z.string().min(4),
  contactName: z.string().trim().min(2).max(120),
  contactPhone: z.string().trim().min(7).max(20),
  notes: z.string().max(1000).optional(),
  radiusKm: z.coerce.number().int().min(5).max(150).default(25),
  notifyLimit: z.coerce.number().int().min(1).max(50).default(15),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export const stageUpdateSchema = z.object({
  stage: z.enum(REQUEST_STAGES),
  note: z.string().max(400).optional(),
});

export const donorCircleRespondSchema = z.object({
  response: z.enum(DONOR_CIRCLE_RESPONSES),
  note: z.string().max(300).optional(),
});

export const inventoryUpsertSchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  component: z.enum(BLOOD_COMPONENTS),
  units: z.coerce.number().int().min(0).max(500),
  expiresAt: z.string().min(4),
});

export const campCreateSchema = z.object({
  title: z.string().trim().min(3).max(160),
  organizerName: z.string().trim().min(2).max(140),
  organizerType: z.enum(["COLLEGE", "NGO", "HOSPITAL", "COMMUNITY"]),
  venue: z.string().trim().min(3).max(220),
  city: z.string().trim().min(2),
  district: z.string().trim().min(2),
  state: z.string().trim().default("Karnataka"),
  startAt: z.string().min(4),
  endAt: z.string().min(4),
  description: z.string().max(1000).optional(),
});

export const donationRecordCreateSchema = z.object({
  donorName: z.string().trim().min(2).max(120),
  donorEmail: z.string().trim().email().toLowerCase().optional().or(z.literal("")),
  bloodGroup: z.enum(BLOOD_GROUPS),
  city: z.string().trim().min(2),
  district: z.string().trim().min(2),
  donationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD"),
  bloodBankName: z.string().trim().min(2).max(160),
  component: z.enum(BLOOD_COMPONENTS).default("Whole Blood"),
  units: z.coerce.number().int().min(1).max(5).default(1),
  verificationStatus: z.enum(["PENDING", "VERIFIED"]).default("PENDING"),
  donationStatus: z.enum(["PENDING", "COMPLETED", "CANCELLED"]).optional(),
});

export const donationVerifySchema = z.object({
  decision: z.enum(["VERIFIED", "REJECTED"]),
});

export const donationStatusSchema = z.object({
  donationStatus: z.enum(["PENDING", "COMPLETED", "CANCELLED"]),
});

export const donationCertToggleSchema = z.object({
  enabled: z.boolean(),
});
