import { BloodGroup } from "../../shared/blood";
import { apiFetch } from "./api";

export type VerificationStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type DonationStatus = "PENDING" | "COMPLETED" | "CANCELLED";

export interface DonationHistoryRecord {
  id: string; // Donation Record ID, e.g. LL-HIST-1001
  donorName: string;
  donorEmail?: string; // Private matching key for "My Donations", never rendered publicly
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  donationDate: string; // YYYY-MM-DD
  bloodBankName: string;
  verificationStatus: VerificationStatus;
  donationStatus: DonationStatus;
  verifiedBy?: string;
  verifiedAt?: string;
  certificateId?: string;
  certificateVerificationId?: string;
  certificateEnabled: boolean;
  isDemo: boolean;
  createdAt: string;
}

const STORAGE_KEY = "lifelink.donationHistory.v1";

const DEMO_SEED_RECORDS: DonationHistoryRecord[] = [
  {
    id: "LL-HIST-1001",
    donorName: "Asha Kulkarni",
    donorEmail: "donor@lifelink.demo",
    bloodGroup: "O-",
    city: "Hubballi",
    district: "Dharwad",
    donationDate: "2026-07-10",
    bloodBankName: "KIMS Regional Blood Bank",
    verificationStatus: "VERIFIED",
    donationStatus: "COMPLETED",
    verifiedBy: "KIMS Blood Bank Staff",
    verifiedAt: "2026-07-10T14:30:00Z",
    certificateId: "CERT-LL-1001-2026",
    certificateVerificationId: "VER-LL-8A41C9",
    certificateEnabled: true,
    isDemo: true,
    createdAt: "2026-07-10T14:00:00Z",
  },
  {
    id: "LL-HIST-1002",
    donorName: "Imran Shaikh",
    donorEmail: "imran.demo@lifelink.demo",
    bloodGroup: "O+",
    city: "Belagavi",
    district: "Belagavi",
    donationDate: "2026-04-20",
    bloodBankName: "KLE Dr. Prabhakar Kore Hospital",
    verificationStatus: "VERIFIED",
    donationStatus: "COMPLETED",
    verifiedBy: "Dr. Kavita Rao",
    verifiedAt: "2026-04-20T16:15:00Z",
    certificateId: "CERT-LL-1002-2026",
    certificateVerificationId: "VER-LL-5B29E1",
    certificateEnabled: true,
    isDemo: true,
    createdAt: "2026-04-20T15:30:00Z",
  },
  {
    id: "LL-HIST-1003",
    donorName: "Priya Nair",
    donorEmail: "priya.demo@lifelink.demo",
    bloodGroup: "AB+",
    city: "Bengaluru",
    district: "Bengaluru Urban",
    donationDate: "2026-05-12",
    bloodBankName: "Bengaluru Lifeline Blood Bank",
    verificationStatus: "VERIFIED",
    donationStatus: "COMPLETED",
    verifiedBy: "Bengaluru Lifeline Blood Bank",
    verifiedAt: "2026-05-12T11:45:00Z",
    certificateId: "CERT-LL-1003-2026",
    certificateVerificationId: "VER-LL-7D12F4",
    certificateEnabled: true,
    isDemo: true,
    createdAt: "2026-05-12T11:00:00Z",
  },
  {
    id: "LL-HIST-1004",
    donorName: "Ravi Patil",
    donorEmail: "ravi.demo@lifelink.demo",
    bloodGroup: "B+",
    city: "Dharwad",
    district: "Dharwad",
    donationDate: "2026-06-02",
    bloodBankName: "SDM Medical Centre & Blood Unit",
    verificationStatus: "VERIFIED",
    donationStatus: "COMPLETED",
    verifiedBy: "Dr. Kavita Rao",
    verifiedAt: "2026-06-02T17:10:00Z",
    certificateId: "CERT-LL-1004-2026",
    certificateVerificationId: "VER-LL-3C90B2",
    certificateEnabled: true,
    isDemo: true,
    createdAt: "2026-06-02T16:20:00Z",
  },
  {
    id: "LL-HIST-1005",
    donorName: "Meera Sharma",
    donorEmail: "meera.demo@lifelink.demo",
    bloodGroup: "A+",
    city: "Hubballi",
    district: "Dharwad",
    donationDate: "2026-10-15",
    bloodBankName: "KIMS Regional Blood Bank",
    verificationStatus: "PENDING",
    donationStatus: "COMPLETED",
    certificateEnabled: false,
    isDemo: true,
    createdAt: "2026-10-15T12:00:00Z",
  },
  {
    id: "LL-HIST-1006",
    donorName: "Suresh Menon",
    donorEmail: "suresh.demo@lifelink.demo",
    bloodGroup: "A-",
    city: "Pune",
    district: "Pune",
    donationDate: "2026-11-22",
    bloodBankName: "Pune Sahyadri Blood Unit",
    verificationStatus: "PENDING",
    donationStatus: "PENDING",
    certificateEnabled: false,
    isDemo: true,
    createdAt: "2026-11-22T10:30:00Z",
  },
];

let memoryFallback: DonationHistoryRecord[] | null = null;

function hasLocalStorage(): boolean {
  try {
    return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
  } catch {
    return false;
  }
}

function stripDemoSuffix(text?: string): string | undefined {
  return text ? text.replace(/\s*\(Demo(?:\s+Admin)?\)/gi, "").trim() : text;
}

function normalizeRecords(records: DonationHistoryRecord[]): { list: DonationHistoryRecord[]; changed: boolean } {
  let changed = false;
  const list = records.map((r) => {
    const bloodBankName = stripDemoSuffix(r.bloodBankName) || r.bloodBankName;
    const verifiedBy = stripDemoSuffix(r.verifiedBy);
    if (bloodBankName !== r.bloodBankName || verifiedBy !== r.verifiedBy) {
      changed = true;
      return { ...r, bloodBankName, verifiedBy };
    }
    return r;
  });
  return { list, changed };
}

export function loadDonationRecords(): DonationHistoryRecord[] {
  if (hasLocalStorage()) {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const { list, changed } = normalizeRecords(parsed);
          if (changed) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
          return list;
        }
      }
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(DEMO_SEED_RECORDS));
      return [...DEMO_SEED_RECORDS];
    } catch {
      return [...DEMO_SEED_RECORDS];
    }
  }
  if (!memoryFallback) {
    memoryFallback = [...DEMO_SEED_RECORDS];
  }
  return [...memoryFallback];
}

export function saveDonationRecords(records: DonationHistoryRecord[]): DonationHistoryRecord[] {
  if (hasLocalStorage()) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    } catch {
      /* ignore quota errors */
    }
  } else {
    memoryFallback = [...records];
  }
  return records;
}

export function resetDonationDemoRecords(): DonationHistoryRecord[] {
  return saveDonationRecords([...DEMO_SEED_RECORDS]);
}

function makeShortHex(seed: string): string {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).toUpperCase().padStart(6, "0").slice(0, 6);
}

function buildCertificateIds(recordId: string, donationDate: string) {
  const year = donationDate.slice(0, 4) || String(new Date().getFullYear());
  const suffix = recordId.replace(/[^A-Z0-9]/gi, "").slice(-6).toUpperCase();
  return {
    certificateId: `CERT-${suffix}-${year}`,
    certificateVerificationId: `VER-LL-${makeShortHex(`${recordId}-${donationDate}-${Date.now()}`)}`,
  };
}

export function canGenerateCertificate(record: DonationHistoryRecord): boolean {
  return (
    record.verificationStatus === "VERIFIED" &&
    record.donationStatus === "COMPLETED" &&
    record.certificateEnabled &&
    Boolean(record.certificateId) &&
    Boolean(record.certificateVerificationId)
  );
}

export interface NewDonationInput {
  donorName: string;
  donorEmail?: string;
  bloodGroup: BloodGroup;
  city: string;
  district: string;
  donationDate: string;
  bloodBankName: string;
  verificationStatus?: "PENDING" | "VERIFIED";
  donationStatus?: DonationStatus;
  verifiedBy?: string;
  isDemo?: boolean;
}

export function addDonationRecord(input: NewDonationInput): DonationHistoryRecord[] {
  const current = loadDonationRecords();
  const nextNum = 1001 + current.length;
  const id = `LL-HIST-${nextNum}-${Math.floor(10 + Math.random() * 89)}`;
  const verificationStatus: VerificationStatus = input.verificationStatus === "VERIFIED" ? "VERIFIED" : "PENDING";
  const donationStatus: DonationStatus = input.donationStatus || (verificationStatus === "VERIFIED" ? "COMPLETED" : "PENDING");

  const shouldIssueCert = verificationStatus === "VERIFIED" && donationStatus === "COMPLETED";
  const certIds = shouldIssueCert ? buildCertificateIds(id, input.donationDate) : {};

  const record: DonationHistoryRecord = {
    id,
    donorName: input.donorName.trim(),
    donorEmail: input.donorEmail?.trim().toLowerCase() || undefined,
    bloodGroup: input.bloodGroup,
    city: input.city.trim(),
    district: input.district.trim(),
    donationDate: input.donationDate,
    bloodBankName: input.bloodBankName.trim(),
    verificationStatus,
    donationStatus,
    verifiedBy: verificationStatus === "VERIFIED" ? input.verifiedBy || "Authorized Staff" : undefined,
    verifiedAt: verificationStatus === "VERIFIED" ? new Date().toISOString() : undefined,
    ...certIds,
    certificateEnabled: shouldIssueCert,
    isDemo: Boolean(input.isDemo),
    createdAt: new Date().toISOString(),
  };

  return saveDonationRecords([record, ...current]);
}

export function verifyDonationRecord(
  id: string,
  decision: "VERIFIED" | "REJECTED",
  verifiedBy: string
): DonationHistoryRecord[] {
  const current = loadDonationRecords();
  const updated = current.map((rec) => {
    if (rec.id !== id) return rec;
    if (decision === "REJECTED") {
      return {
        ...rec,
        verificationStatus: "REJECTED" as const,
        certificateEnabled: false,
        verifiedBy,
        verifiedAt: new Date().toISOString(),
      };
    }

    const certIds =
      rec.certificateId && rec.certificateVerificationId
        ? { certificateId: rec.certificateId, certificateVerificationId: rec.certificateVerificationId }
        : buildCertificateIds(rec.id, rec.donationDate);

    return {
      ...rec,
      verificationStatus: "VERIFIED" as const,
      donationStatus: "COMPLETED" as const,
      verifiedBy,
      verifiedAt: new Date().toISOString(),
      ...certIds,
      certificateEnabled: true,
    };
  });
  return saveDonationRecords(updated);
}

export function updateDonationStatus(id: string, donationStatus: DonationStatus): DonationHistoryRecord[] {
  const current = loadDonationRecords();
  const updated = current.map((rec) => {
    if (rec.id !== id) return rec;
    const isNowCompleteAndVerified = rec.verificationStatus === "VERIFIED" && donationStatus === "COMPLETED";
    const certIds =
      isNowCompleteAndVerified && (!rec.certificateId || !rec.certificateVerificationId)
        ? buildCertificateIds(rec.id, rec.donationDate)
        : {};
    return {
      ...rec,
      donationStatus,
      ...certIds,
      certificateEnabled: isNowCompleteAndVerified ? rec.certificateEnabled : false,
    };
  });
  return saveDonationRecords(updated);
}

export function setCertificateEnabled(id: string, enabled: boolean): DonationHistoryRecord[] {
  const current = loadDonationRecords();
  const updated = current.map((rec) => {
    if (rec.id !== id) return rec;
    if (rec.verificationStatus !== "VERIFIED" || rec.donationStatus !== "COMPLETED") {
      return { ...rec, certificateEnabled: false };
    }
    const certIds =
      enabled && (!rec.certificateId || !rec.certificateVerificationId)
        ? buildCertificateIds(rec.id, rec.donationDate)
        : {};
    return { ...rec, ...certIds, certificateEnabled: enabled };
  });
  return saveDonationRecords(updated);
}

export interface HistoryFilters {
  query?: string;
  bloodGroup?: string;
  city?: string;
  donationDate?: string;
  mineOnly?: boolean;
  userEmail?: string;
  userName?: string;
}

export function filterCompletedVerifiedDonations(
  records: DonationHistoryRecord[],
  filters: HistoryFilters = {}
): DonationHistoryRecord[] {
  const q = (filters.query || "").trim().toLowerCase();
  const city = (filters.city || "").trim().toLowerCase();
  const bg = (filters.bloodGroup || "").trim();
  const dt = (filters.donationDate || "").trim();
  const userEmail = (filters.userEmail || "").trim().toLowerCase();
  const userName = (filters.userName || "").trim().toLowerCase();

  return records
    .filter((r) => r.verificationStatus === "VERIFIED" && r.donationStatus === "COMPLETED")
    .filter((r) => {
      if (q && !r.donorName.toLowerCase().includes(q) && !r.id.toLowerCase().includes(q) && !r.bloodBankName.toLowerCase().includes(q)) {
        return false;
      }
      if (bg && r.bloodGroup !== bg) return false;
      if (city && !r.city.toLowerCase().includes(city) && !r.district.toLowerCase().includes(city)) return false;
      if (dt && r.donationDate !== dt) return false;
      if (filters.mineOnly) {
        const emailMatch = userEmail && r.donorEmail?.toLowerCase() === userEmail;
        const nameMatch = userName && r.donorName.toLowerCase() === userName;
        if (!emailMatch && !nameMatch) return false;
      }
      return true;
    })
    .sort((a, b) => b.donationDate.localeCompare(a.donationDate));
}

export function findVerifiedCertificate(
  records: DonationHistoryRecord[],
  code: string
): DonationHistoryRecord | null {
  const needle = code.trim().toUpperCase();
  if (!needle) return null;
  return (
    records.find(
      (r) =>
        canGenerateCertificate(r) &&
        (r.certificateId?.toUpperCase() === needle ||
          r.certificateVerificationId?.toUpperCase() === needle ||
          r.id.toUpperCase() === needle)
    ) || null
  );
}

// --- Live Database API Functions (/api/donations) ---

export async function fetchPublicDonationsApi(filters: HistoryFilters = {}) {
  const params = new URLSearchParams();
  if (filters.query) params.set("query", filters.query);
  if (filters.bloodGroup) params.set("bloodGroup", filters.bloodGroup);
  if (filters.city) params.set("city", filters.city);
  if (filters.donationDate) params.set("donationDate", filters.donationDate);
  if (filters.mineOnly) params.set("mine", "true");
  const qs = params.toString();
  return apiFetch<{
    records: DonationHistoryRecord[];
    totalVerifiedCount: number;
    myPending: DonationHistoryRecord[];
  }>(`/api/donations${qs ? `?${qs}` : ""}`);
}

export async function verifyCertificateApi(code: string) {
  return apiFetch<{ record: DonationHistoryRecord }>(`/api/donations/verify/${encodeURIComponent(code.trim())}`);
}

export async function fetchManagedDonationsApi() {
  return apiFetch<{ records: DonationHistoryRecord[] }>("/api/donations/manage");
}

export async function createDonationRecordApi(input: NewDonationInput) {
  return apiFetch<{ record: DonationHistoryRecord }>("/api/donations", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function verifyDonationRecordApi(id: string, decision: "VERIFIED" | "REJECTED") {
  return apiFetch<{ record: DonationHistoryRecord }>(`/api/donations/${encodeURIComponent(id)}/verify`, {
    method: "PATCH",
    body: JSON.stringify({ decision }),
  });
}

export async function updateDonationStatusApi(id: string, donationStatus: DonationStatus) {
  return apiFetch<{ record: DonationHistoryRecord }>(`/api/donations/${encodeURIComponent(id)}/status`, {
    method: "PATCH",
    body: JSON.stringify({ donationStatus }),
  });
}

export async function toggleCertificateApi(id: string, enabled: boolean) {
  return apiFetch<{ record: DonationHistoryRecord }>(`/api/donations/${encodeURIComponent(id)}/certificate`, {
    method: "PATCH",
    body: JSON.stringify({ enabled }),
  });
}
