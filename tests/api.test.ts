import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../server/app";
import { prisma } from "../server/db";
import { seedDatabase } from "../prisma/seed";

const app = createApp();

beforeAll(async () => {
  await seedDatabase(prisma);
});

afterAll(async () => {
  await prisma.donorProfile.deleteMany({
    where: { user: { email: { endsWith: "@lifelink.test" } } },
  });
  await prisma.donorProfile.deleteMany({
    where: { fullName: "Neha Kulkarni" },
  });
  await prisma.otpToken.deleteMany({
    where: { email: { endsWith: "@lifelink.test" } },
  });
  await prisma.user.deleteMany({
    where: { email: { endsWith: "@lifelink.test" } },
  });
});

describe("LifeLink Blood Connect API", () => {
  it("reports health status", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it("rejects under-18 donor registration", async () => {
    const minorDob = new Date(Date.now() - 16 * 365 * 86400000).toISOString().slice(0, 10);
    const res = await request(app).post("/api/auth/register").send({
      email: `minor-${Date.now()}@lifelink.test`,
      password: "Password123!",
      fullName: "Young User",
      phone: "+91 90000 11111",
      role: "DONOR",
      dob: minorDob,
      bloodGroup: "O+",
    });
    expect(res.status).toBe(400);
    expect(res.body.error).toContain("18");
  });

  it("registers, verifies OTP, and logs in an adult donor", async () => {
    const email = `adult-${Date.now()}@lifelink.test`;
    const reg = await request(app).post("/api/auth/register").send({
      email,
      password: "Password123!",
      fullName: "Adult Donor Test",
      phone: "+91 98000 22222",
      role: "DONOR",
      dob: "1996-04-10",
      bloodGroup: "A+",
      city: "Hubballi",
      district: "Dharwad",
      state: "Karnataka",
    });
    expect(reg.status).toBe(201);
    expect(reg.body.devOtpPreview).toHaveLength(6);

    const verify = await request(app).post("/api/auth/verify-otp").send({
      email,
      code: reg.body.devOtpPreview,
    });
    expect(verify.status).toBe(200);
    expect(verify.body.verified).toBe(true);

    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${reg.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.verified).toBe(true);
  });

  it("protects donor privacy in search and public QR verification", async () => {
    const searchRes = await request(app).get("/api/donors/search?bloodGroup=O-");
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.donors.length).toBeGreaterThan(0);
    expect(searchRes.body.donors[0].maskedPhone).toContain("••••");
    expect(searchRes.body.donors[0].phone).toBeUndefined();

    const qrRes = await request(app).get("/api/donors/verify/LL-D1001");
    expect(qrRes.status).toBe(200);
    expect(qrRes.body.verification.donorCode).toBe("LL-D1001");
    expect(qrRes.body.verification.phone).toBeUndefined();
    expect(qrRes.body.verification.email).toBeUndefined();
  });

  it("enforces role-based access control on inventory and admin endpoints", async () => {
    const donorLogin = await request(app).post("/api/auth/login").send({
      email: "donor@lifelink.demo",
      password: "LifeLink@2026",
    });
    expect(donorLogin.status).toBe(200);
    const donorToken = donorLogin.body.token;

    const invForbidden = await request(app)
      .put("/api/blood-banks/inventory")
      .set("Authorization", `Bearer ${donorToken}`)
      .send({
        bloodGroup: "O+",
        component: "Whole Blood",
        units: 5,
        expiresAt: new Date(Date.now() + 10 * 86400000).toISOString(),
      });
    expect(invForbidden.status).toBe(403);

    const adminForbidden = await request(app)
      .get("/api/admin/overview")
      .set("Authorization", `Bearer ${donorToken}`);
    expect(adminForbidden.status).toBe(403);

    const bankLogin = await request(app).post("/api/auth/login").send({
      email: "bank@lifelink.demo",
      password: "LifeLink@2026",
    });
    const invOk = await request(app)
      .put("/api/blood-banks/inventory")
      .set("Authorization", `Bearer ${bankLogin.body.token}`)
      .send({
        bloodGroup: "O+",
        component: "Whole Blood",
        units: 14,
        expiresAt: new Date(Date.now() + 25 * 86400000).toISOString(),
      });
    expect(invOk.status).toBe(200);
  });

  it("creates an emergency request, computes matches, and triggers donor circle", async () => {
    const seekerLogin = await request(app).post("/api/auth/login").send({
      email: "seeker@lifelink.demo",
      password: "LifeLink@2026",
    });
    const token = seekerLogin.body.token;

    const created = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${token}`)
      .send({
        patientRef: "Test Patient 1",
        bloodGroup: "O-",
        component: "Whole Blood",
        units: 1,
        hospitalName: "KIMS Test",
        hospitalAddress: "Vidyanagar, Hubballi",
        city: "Hubballi",
        district: "Dharwad",
        priority: "CRITICAL",
        requiredBy: new Date(Date.now() + 4 * 3600000).toISOString(),
        contactName: "Test Contact",
        contactPhone: "+91 98111 22001",
      });
    expect(created.status).toBe(201);
    expect(created.body.matching.matches.length).toBeGreaterThan(0);

    const circle = await request(app)
      .post(`/api/requests/${created.body.request.id}/trigger-circle`)
      .set("Authorization", `Bearer ${token}`)
      .send({ radiusKm: 40 });
    expect(circle.status).toBe(200);
    expect(circle.body.notifiedCount).toBeGreaterThan(0);
  });

  it("provides shortage warnings and safe AI assistant fallback", async () => {
    const analyticsRes = await request(app).get("/api/analytics");
    expect(analyticsRes.status).toBe(200);
    expect(analyticsRes.body.shortageWarnings).toHaveLength(8);

    const chatRes = await request(app)
      .post("/api/assistant/chat")
      .send({ message: "Can you diagnose my fever?" });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.reply.toLowerCase()).toContain("cannot diagnose");
  });

  it("registers donor height, weight, diseases, and location coordinates", async () => {
    const res = await request(app).post("/api/donors/register").send({
      fullName: "Neha Kulkarni",
      dob: "1995-08-15",
      bloodGroup: "B+",
      gender: "female",
      heightCm: 164,
      weightKg: 58,
      diseases: "None",
      phone: "+91 98450 99887",
      email: `neha-${Date.now()}@lifelink.test`,
      state: "Karnataka",
      district: "Bengaluru Urban",
      city: "Bengaluru",
      locationArea: "Indiranagar",
      availability: "AVAILABLE",
      emergencyConsent: true,
    });
    expect(res.status).toBe(201);
    expect(res.body.donor.heightCm).toBe(164);
    expect(res.body.donor.weightKg).toBe(58);
    expect(res.body.donor.diseases).toBe("None");
    expect(res.body.donor.locationArea).toBe("Indiranagar");
    expect(res.body.donor.lat).toBeCloseTo(12.9716, 2);
    expect(res.body.donor.lng).toBeCloseTo(77.5946, 2);
  });

  it("persists verified donation records & certificate verification in database with RBAC", async () => {
    const seekerLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "seeker@lifelink.demo", password: "LifeLink@2026" });
    const seekerToken = seekerLogin.body.token;

    const deniedCreate = await request(app)
      .post("/api/donations")
      .set("Authorization", `Bearer ${seekerToken}`)
      .send({
        donorName: "Unauthorized Entry",
        bloodGroup: "O+",
        city: "Hubballi",
        district: "Dharwad",
        donationDate: "2026-12-08",
        bloodBankName: "KIMS Regional Blood Bank",
      });
    expect(deniedCreate.status).toBe(403);

    const bankLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "bank@lifelink.demo", password: "LifeLink@2026" });
    const bankToken = bankLogin.body.token;

    const created = await request(app)
      .post("/api/donations")
      .set("Authorization", `Bearer ${bankToken}`)
      .send({
        donorName: "Vikram Joshi",
        donorEmail: "vikram@lifelink.test",
        bloodGroup: "AB+",
        city: "Hubballi",
        district: "Dharwad",
        donationDate: "2026-12-09",
        bloodBankName: "KIMS Regional Blood Bank",
        verificationStatus: "PENDING",
      });
    expect(created.status).toBe(201);
    const recId = created.body.record.id;

    // Pending record must not be publicly verified
    const pubBefore = await request(app).get("/api/donations?query=Vikram");
    expect(pubBefore.status).toBe(200);
    expect(pubBefore.body.records).toHaveLength(0);

    // Blood bank verifies donation
    const verified = await request(app)
      .patch(`/api/donations/${recId}/verify`)
      .set("Authorization", `Bearer ${bankToken}`)
      .send({ decision: "VERIFIED" });
    expect(verified.status).toBe(200);
    expect(verified.body.record.certificateId).toBeTruthy();

    const verLookup = await request(app).get(
      `/api/donations/verify/${verified.body.record.certificateVerificationId}`
    );
    expect(verLookup.status).toBe(200);
    expect(verLookup.body.record.donorName).toBe("Vikram Joshi");
    expect(verLookup.body.record.donorEmail).toBeUndefined();

    // Clean up test donation row
    await prisma.donationRecord.deleteMany({ where: { donorEmail: "vikram@lifelink.test" } });
  });

  it("blocks unauthenticated donor profile hijack and unauthorized request stage changes", async () => {
    const hijack = await request(app).post("/api/donors/register").send({
      fullName: "Unauthorized Overwrite",
      dob: "1995-05-05",
      bloodGroup: "O+",
      heightCm: 170,
      weightKg: 65,
      phone: "+91 90000 00001",
      email: "admin@lifelink.demo",
      state: "Karnataka",
      district: "Dharwad",
      city: "Hubballi",
      emergencyConsent: true,
    });
    expect(hijack.status).toBe(409);

    const seekerLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "seeker@lifelink.demo", password: "LifeLink@2026" });
    const donorLogin = await request(app)
      .post("/api/auth/login")
      .send({ email: "donor@lifelink.demo", password: "LifeLink@2026" });

    const created = await request(app)
      .post("/api/requests")
      .set("Authorization", `Bearer ${seekerLogin.body.token}`)
      .send({
        patientRef: "Auth Scope Patient",
        bloodGroup: "A+",
        component: "Whole Blood",
        units: 1,
        hospitalName: "KIMS Scope Check",
        hospitalAddress: "Hubballi",
        city: "Hubballi",
        district: "Dharwad",
        priority: "HIGH",
        requiredBy: new Date(Date.now() + 3600000).toISOString(),
        contactName: "Seeker",
        contactPhone: "+91 98111 00002",
      });
    expect(created.status).toBe(201);

    const backupsOk = await request(app).get(`/api/requests/${created.body.request.id}/backups`);
    expect(backupsOk.status).toBe(200);
    expect(Array.isArray(backupsOk.body.matches)).toBe(true);

    const forbiddenStage = await request(app)
      .patch(`/api/requests/${created.body.request.id}/stage`)
      .set("Authorization", `Bearer ${donorLogin.body.token}`)
      .send({ stage: "CLOSED" });
    expect(forbiddenStage.status).toBe(403);

    await prisma.bloodRequest.delete({ where: { id: created.body.request.id } });
  });
});
