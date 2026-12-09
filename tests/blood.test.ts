// @vitest-environment node
import { describe, expect, it } from "vitest";
import { BLOOD_GROUPS, compatibleDonors, compatibleRecipients } from "../shared/blood";

describe("Blood Group Donor and Recipient Compatibility", () => {
  it("recognizes O- as universal red-cell donor for all 8 blood groups", () => {
    const recipients = compatibleRecipients("O-");
    expect(recipients).toHaveLength(8);
    for (const bg of BLOOD_GROUPS) {
      expect(recipients).toContain(bg);
    }
  });

  it("recognizes AB+ as universal red-cell recipient and O- restricted to O- donors", () => {
    expect(compatibleDonors("AB+")).toHaveLength(8);
    expect(compatibleDonors("O-")).toEqual(["O-"]);
    expect(compatibleRecipients("AB+")).toEqual(["AB+"]);
  });

  it("keeps donor/recipient compatibility symmetric", () => {
    for (const donor of BLOOD_GROUPS) {
      for (const recipient of compatibleRecipients(donor)) {
        expect(compatibleDonors(recipient)).toContain(donor);
      }
    }
  });
});
