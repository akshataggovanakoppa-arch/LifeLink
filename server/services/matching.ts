import { prisma } from "../db";
import {
  BLOOD_GROUPS,
  BloodGroup,
  MEDICAL_DISCLAIMER,
  MIN_DONATION_INTERVAL_DAYS,
  daysSinceDate,
  haversineKm,
  isCompatible,
} from "../../shared/blood";
import { maskPhone } from "../config";

export interface MatchSource {
  sourceType: "BLOOD_BANK" | "DONOR";
  id: string;
  name: string;
  bloodGroup: string;
  component?: string;
  unitsAvailable?: number;
  city: string;
  district: string;
  verified: boolean;
  distanceKm: number;
  score: number;
  explanation: string;
  contactMasked: string;
  isDemo: boolean;
}

export async function findSmartMatches(params: {
  bloodGroup: BloodGroup;
  component?: string;
  lat: number;
  lng: number;
  excludeBankIds?: string[];
  excludeDonorIds?: string[];
}) {
  const banks = await prisma.bloodBank.findMany({
    include: { inventory: true },
  });
  const donors = await prisma.donorProfile.findMany({
    where: { emergencyConsent: true, availability: { not: "UNAVAILABLE" } },
  });

  const bankMatches: MatchSource[] = [];
  for (const bank of banks) {
    if (params.excludeBankIds?.includes(bank.id)) continue;
    const distanceKm = haversineKm(params.lat, params.lng, bank.lat, bank.lng);

    for (const inv of bank.inventory) {
      if (inv.units <= 0 || inv.expiresAt < new Date()) continue;
      const bg = inv.bloodGroup as BloodGroup;
      if (!isCompatible(bg, params.bloodGroup)) continue;

      const exactGroup = bg === params.bloodGroup;
      const exactComponent = !params.component || inv.component === params.component;
      let score = 50;
      const reasons: string[] = [];
      if (exactGroup) {
        score += 25;
        reasons.push("Exact blood group match");
      } else {
        score += 12;
        reasons.push(`Compatible donor group (${bg})`);
      }
      if (exactComponent) {
        score += 15;
        reasons.push(`Has ${inv.component}`);
      }
      if (bank.verified) {
        score += 10;
        reasons.push("Verified institution");
      }
      score -= Math.min(25, Math.round(distanceKm / 10));
      reasons.push(`${inv.units} units in stock`, `${distanceKm} km away`);

      bankMatches.push({
        sourceType: "BLOOD_BANK",
        id: bank.id,
        name: bank.name,
        bloodGroup: bg,
        component: inv.component,
        unitsAvailable: inv.units,
        city: bank.city,
        district: bank.district,
        verified: bank.verified,
        distanceKm,
        score,
        explanation: reasons.join(" · "),
        contactMasked: bank.phone,
        isDemo: bank.isDemo,
      });
    }
  }

  const donorMatches: MatchSource[] = [];
  for (const donor of donors) {
    if (params.excludeDonorIds?.includes(donor.id)) continue;
    const bg = donor.bloodGroup as BloodGroup;
    if (!isCompatible(bg, params.bloodGroup)) continue;

    const daysSince = daysSinceDate(donor.lastDonationDate?.toISOString());
    if (daysSince !== null && daysSince < MIN_DONATION_INTERVAL_DAYS) continue;

    const distanceKm = haversineKm(params.lat, params.lng, donor.lat, donor.lng);
    const exactGroup = bg === params.bloodGroup;
    let score = 40;
    const reasons: string[] = [];

    if (exactGroup) {
      score += 25;
      reasons.push("Exact blood group");
    } else {
      score += 12;
      reasons.push(`Compatible group (${bg})`);
    }
    if (donor.verified) {
      score += 15;
      reasons.push("Verified donor");
    }
    if (donor.availability === "AVAILABLE" || donor.availability === "EMERGENCIES") {
      score += 10;
      reasons.push(`Status: ${donor.availability}`);
    }
    if (daysSince === null || daysSince >= MIN_DONATION_INTERVAL_DAYS) {
      reasons.push("Interval elapsed (self-reported)");
    }
    score -= Math.min(25, Math.round(distanceKm / 10));
    reasons.push(`${distanceKm} km away`);

    donorMatches.push({
      sourceType: "DONOR",
      id: donor.id,
      name: donor.fullName,
      bloodGroup: bg,
      city: donor.city,
      district: donor.district,
      verified: donor.verified,
      distanceKm,
      score,
      explanation: reasons.join(" · "),
      contactMasked: maskPhone(donor.phone),
      isDemo: donor.isDemo,
    });
  }

  const combined = [...bankMatches, ...donorMatches].sort((a, b) => b.score - a.score);
  return {
    disclaimer: MEDICAL_DISCLAIMER,
    matches: combined,
    bloodBankBackups: bankMatches.sort((a, b) => b.score - a.score),
    donorBackups: donorMatches.sort((a, b) => b.score - a.score),
  };
}

export async function computeShortageWarnings() {
  const inventory = await prisma.inventoryItem.findMany();
  const requests = await prisma.bloodRequest.findMany();

  const stockByGroup: Record<string, number> = {};
  const demandByGroup: Record<string, number> = {};
  for (const bg of BLOOD_GROUPS) {
    stockByGroup[bg] = 0;
    demandByGroup[bg] = 0;
  }
  for (const item of inventory) {
    if (item.expiresAt > new Date()) {
      stockByGroup[item.bloodGroup] = (stockByGroup[item.bloodGroup] || 0) + item.units;
    }
  }
  for (const req of requests) {
    demandByGroup[req.bloodGroup] = (demandByGroup[req.bloodGroup] || 0) + req.units;
  }

  // Seasonal factor (e.g., summer/monsoon surge indicator)
  const month = new Date().getMonth() + 1;
  const seasonalFactor = [5, 6, 7, 8, 9, 10].includes(month) ? 1.25 : 1.05;

  return BLOOD_GROUPS.map((bg) => {
    const confirmedUnits = stockByGroup[bg] || 0;
    const recentDemand = demandByGroup[bg] || 0;
    const projectedDemand = Math.max(4, Math.ceil((recentDemand + 2) * seasonalFactor));
    const confirmedShortage = confirmedUnits <= 3;
    const predictedShortage = !confirmedShortage && confirmedUnits < projectedDemand;
    const riskLevel = confirmedShortage ? "CONFIRMED_LOW" : predictedShortage ? "PREDICTED_RISK" : "HEALTHY";

    return {
      bloodGroup: bg,
      confirmedUnits,
      recentDemand,
      projectedDemand,
      riskLevel,
      note: confirmedShortage
        ? "Confirmed low verified inventory across active blood banks."
        : predictedShortage
          ? "Estimated shortage warning based on demand trend and seasonal factor (predicted, not confirmed out-of-stock)."
          : "Stock levels currently cover projected demand.",
    };
  });
}
