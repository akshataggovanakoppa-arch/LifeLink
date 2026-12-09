// @vitest-environment node
import { beforeEach, describe, expect, it } from "vitest";
import {
  addDonationRecord,
  canGenerateCertificate,
  filterCompletedVerifiedDonations,
  findVerifiedCertificate,
  resetDonationDemoRecords,
  setCertificateEnabled,
  updateDonationStatus,
  verifyDonationRecord,
} from "../src/lib/donationHistory";

describe("Donation History & Certificate Verification", () => {
  beforeEach(() => {
    resetDonationDemoRecords();
  });

  it("shows only VERIFIED and COMPLETED donations in Donation History", () => {
    const records = resetDonationDemoRecords();
    const visible = filterCompletedVerifiedDonations(records);
    expect(visible.length).toBe(4);
    for (const r of visible) {
      expect(r.verificationStatus).toBe("VERIFIED");
      expect(r.donationStatus).toBe("COMPLETED");
      expect(canGenerateCertificate(r)).toBe(true);
    }
  });

  it("filters by name, blood group, city, donation date, and mineOnly", () => {
    const records = resetDonationDemoRecords();
    expect(filterCompletedVerifiedDonations(records, { query: "Asha" })).toHaveLength(1);
    expect(filterCompletedVerifiedDonations(records, { bloodGroup: "O-" })).toHaveLength(1);
    expect(filterCompletedVerifiedDonations(records, { city: "Belagavi" })).toHaveLength(1);
    expect(filterCompletedVerifiedDonations(records, { donationDate: "2026-06-02" })).toHaveLength(1);
    expect(
      filterCompletedVerifiedDonations(records, { mineOnly: true, userEmail: "donor@lifelink.demo" })
    ).toHaveLength(1);
  });

  it("does not allow certificates for pending or rejected donations until verified", () => {
    let records = addDonationRecord({
      donorName: "Karthik Rao",
      bloodGroup: "A+",
      city: "Mysuru",
      district: "Mysuru",
      donationDate: "2026-12-01",
      bloodBankName: "Mysuru Regional Blood Bank",
      verificationStatus: "PENDING",
      donationStatus: "COMPLETED",
    });

    const added = records[0];
    expect(added.verificationStatus).toBe("PENDING");
    expect(canGenerateCertificate(added)).toBe(false);
    expect(filterCompletedVerifiedDonations(records, { query: "Karthik" })).toHaveLength(0);

    // Verify by Admin
    records = verifyDonationRecord(added.id, "VERIFIED", "Dr. Kavita Rao");
    const verified = records.find((r) => r.id === added.id)!;
    expect(verified.verificationStatus).toBe("VERIFIED");
    expect(verified.donationStatus).toBe("COMPLETED");
    expect(canGenerateCertificate(verified)).toBe(true);
    expect(findVerifiedCertificate(records, verified.certificateVerificationId!)).not.toBeNull();

    // Disable certificate generation
    records = setCertificateEnabled(added.id, false);
    expect(canGenerateCertificate(records.find((r) => r.id === added.id)!)).toBe(false);
    expect(findVerifiedCertificate(records, verified.certificateVerificationId!)).toBeNull();

    // Reject or cancel revokes certificate eligibility
    records = updateDonationStatus(added.id, "CANCELLED");
    expect(canGenerateCertificate(records.find((r) => r.id === added.id)!)).toBe(false);
  });
});
