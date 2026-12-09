export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export const BLOOD_COMPONENTS = [
  "Whole Blood",
  "Packed Red Blood Cells (PRBC)",
  "Platelets (RDP/SDP)",
  "Fresh Frozen Plasma (FFP)",
  "Cryoprecipitate",
] as const;
export type BloodComponent = (typeof BLOOD_COMPONENTS)[number];

export const USER_ROLES = ["DONOR", "SEEKER", "BLOOD_BANK", "ADMIN"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const REQUEST_STAGES = [
  "SUBMITTED",
  "VERIFICATION_PENDING",
  "VERIFIED",
  "SOURCE_IDENTIFIED",
  "BLOOD_BANK_CONFIRMED",
  "FULFILLED",
  "CLOSED",
] as const;
export type RequestStage = (typeof REQUEST_STAGES)[number];

export const DONOR_CIRCLE_RESPONSES = ["PENDING", "AVAILABLE", "UNAVAILABLE", "NEED_INFO"] as const;
export type DonorCircleResponse = (typeof DONOR_CIRCLE_RESPONSES)[number];

// Donor groups compatible for red-cell / whole-blood recipient matching (informational only;
// qualified blood-bank staff always perform final crossmatching and issue decisions).
export const CAN_RECEIVE_FROM: Record<BloodGroup, BloodGroup[]> = {
  "A+": ["A+", "A-", "O+", "O-"],
  "A-": ["A-", "O-"],
  "B+": ["B+", "B-", "O+", "O-"],
  "B-": ["B-", "O-"],
  "AB+": ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
  "AB-": ["A-", "B-", "AB-", "O-"],
  "O+": ["O+", "O-"],
  "O-": ["O-"],
};

export const CAN_DONATE_TO: Record<BloodGroup, BloodGroup[]> = {
  "O-": ["O-", "O+", "A-", "A+", "B-", "B+", "AB-", "AB+"],
  "O+": ["O+", "A+", "B+", "AB+"],
  "A-": ["A-", "A+", "AB-", "AB+"],
  "A+": ["A+", "AB+"],
  "B-": ["B-", "B+", "AB-", "AB+"],
  "B+": ["B+", "AB+"],
  "AB-": ["AB-", "AB+"],
  "AB+": ["AB+"],
};

export function isCompatible(donor: BloodGroup, recipient: BloodGroup): boolean {
  return CAN_RECEIVE_FROM[recipient].includes(donor);
}

export function compatibleDonors(recipient: BloodGroup): BloodGroup[] {
  return CAN_RECEIVE_FROM[recipient];
}

export function compatibleRecipients(donor: BloodGroup): BloodGroup[] {
  return CAN_DONATE_TO[donor];
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function calculateAgeFromDob(dobIso: string): number {
  const dob = new Date(dobIso);
  if (Number.isNaN(dob.getTime())) return 0;
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const monthDiff = now.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
    age -= 1;
  }
  return age;
}

export function daysSinceDate(isoDate?: string | null): number | null {
  if (!isoDate) return null;
  const dt = new Date(isoDate);
  if (Number.isNaN(dt.getTime())) return null;
  return Math.floor((Date.now() - dt.getTime()) / (1000 * 60 * 60 * 24));
}

export const MIN_DONATION_INTERVAL_DAYS = 90;

export const BADGE_CATALOG = [
  {
    code: "FIRST_TIME_HERO",
    title: "First-Time Hero",
    description: "Completed your first verified voluntary blood donation.",
    threshold: 1,
    kind: "donations",
  },
  {
    code: "LIFE_SAVER",
    title: "Life Saver",
    description: "Completed 3 or more verified voluntary blood donations.",
    threshold: 3,
    kind: "donations",
  },
  {
    code: "COMMUNITY_CHAMPION",
    title: "Community Champion",
    description: "Completed 5 or more verified donations or camp contributions.",
    threshold: 5,
    kind: "donations",
  },
  {
    code: "VOLUNTEER_STAR",
    title: "Volunteer Star",
    description: "Registered and actively supported community donation camps.",
    threshold: 1,
    kind: "volunteering",
  },
  {
    code: "AMBASSADOR",
    title: "Blood Donation Ambassador",
    description: "Responded promptly to emergency donor circle alerts and camps.",
    threshold: 2,
    kind: "circle",
  },
] as const;

export const MEDICAL_DISCLAIMER =
  "LifeLink is a blood donor coordination platform, not a medical service. All blood compatibility checks, crossmatching, infectious disease screening, and final transfusion clearance must be performed by qualified blood-bank medical staff.";
