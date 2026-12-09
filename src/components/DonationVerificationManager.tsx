import { FormEvent, useEffect, useState } from "react";
import { Award, CheckCircle2, FileCheck2, PlusCircle, ShieldCheck, XCircle } from "lucide-react";
import { BLOOD_GROUPS, BloodGroup } from "../../shared/blood";
import {
  DonationHistoryRecord,
  DonationStatus,
  canGenerateCertificate,
  createDonationRecordApi,
  fetchManagedDonationsApi,
  toggleCertificateApi,
  updateDonationStatusApi,
  verifyDonationRecordApi,
} from "../lib/donationHistory";
import DonationCertificateModal from "./DonationCertificateModal";

interface Props {
  verifierName: string;
}

export default function DonationVerificationManager({ verifierName }: Props) {
  const [records, setRecords] = useState<DonationHistoryRecord[]>([]);
  const [donorName, setDonorName] = useState("");
  const [donorEmail, setDonorEmail] = useState("");
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>("O+");
  const [city, setCity] = useState("Hubballi");
  const [district, setDistrict] = useState("Dharwad");
  const [donationDate, setDonationDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [bloodBankName, setBloodBankName] = useState("");
  const [initialVerify, setInitialVerify] = useState<"PENDING" | "VERIFIED">("PENDING");
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [previewRecord, setPreviewRecord] = useState<DonationHistoryRecord | null>(null);

  const loadManaged = async () => {
    try {
      const res = await fetchManagedDonationsApi();
      setRecords(res.records);
    } catch (err) {
      setErrMsg((err as Error).message || "Failed to load donation records.");
    }
  };

  useEffect(() => {
    void loadManaged();
  }, []);

  const verifiedCompletedCount = records.filter(
    (r) => r.verificationStatus === "VERIFIED" && r.donationStatus === "COMPLETED"
  ).length;
  const pendingCount = records.filter((r) => r.verificationStatus === "PENDING").length;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!donorName.trim() || !bloodBankName.trim()) return;
    setErrMsg(null);
    try {
      const res = await createDonationRecordApi({
        donorName,
        donorEmail: donorEmail || undefined,
        bloodGroup,
        city,
        district,
        donationDate,
        bloodBankName,
        verificationStatus: initialVerify,
        donationStatus: initialVerify === "VERIFIED" ? "COMPLETED" : "PENDING",
        verifiedBy: initialVerify === "VERIFIED" ? verifierName : undefined,
      });
      setRecords((prev) => [res.record, ...prev]);
      setDonorName("");
      setDonorEmail("");
      setMsg(`Donation record ${res.record.id} saved with status: ${initialVerify}.`);
    } catch (err) {
      setErrMsg((err as Error).message || "Could not save donation record.");
    }
  };

  const handleVerify = async (id: string, decision: "VERIFIED" | "REJECTED") => {
    setErrMsg(null);
    try {
      const res = await verifyDonationRecordApi(id, decision);
      setRecords((prev) => prev.map((r) => (r.id === id ? res.record : r)));
      setMsg(`Record ${id} marked as ${decision}.`);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const handleStatusChange = async (id: string, status: DonationStatus) => {
    setErrMsg(null);
    try {
      const res = await updateDonationStatusApi(id, status);
      setRecords((prev) => prev.map((r) => (r.id === id ? res.record : r)));
      setMsg(`Record ${id} donation status updated to ${status}.`);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  const handleToggleCert = async (id: string, enabled: boolean) => {
    setErrMsg(null);
    try {
      const res = await toggleCertificateApi(id, enabled);
      setRecords((prev) => prev.map((r) => (r.id === id ? res.record : r)));
      setMsg(`Certificate generation ${enabled ? "enabled" : "disabled"} for ${id}.`);
    } catch (err) {
      setErrMsg((err as Error).message);
    }
  };

  return (
    <section className="card space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <FileCheck2 size={18} className="text-crimson" /> Donation History &amp; Certificate Management
          </h2>
          <p className="text-xs" style={{ color: "var(--muted)" }}>
            Enter, verify, or reject donation records. Only Verified + Completed donations can issue certificates.
          </p>
        </div>
        <div className="flex gap-2 text-xs font-bold">
          <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
            Total Verified Donations: {verifiedCompletedCount}
          </span>
          <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
            Pending Review: {pendingCount}
          </span>
        </div>
      </div>

      {msg && <div className="rounded-2xl bg-emerald-50 p-3 text-xs font-bold text-emerald-900">{msg}</div>}
      {errMsg && <div className="rounded-2xl bg-red-50 p-3 text-xs font-bold text-red-800">{errMsg}</div>}

      <form onSubmit={handleCreate} className="rounded-2xl border p-4" style={{ borderColor: "var(--border)", background: "var(--input)" }}>
        <h3 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold">
          <PlusCircle size={15} className="text-crimson" /> Record New Blood Donation
        </h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input className="field" required placeholder="Donor Full Name" value={donorName} onChange={(e) => setDonorName(e.target.value)} />
          <select className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}>
            {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <input className="field" type="date" required value={donationDate} onChange={(e) => setDonationDate(e.target.value)} />
          <input className="field" required placeholder="Blood Bank / Hospital Name" value={bloodBankName} onChange={(e) => setBloodBankName(e.target.value)} />
          <input className="field" required placeholder="City" value={city} onChange={(e) => setCity(e.target.value)} />
          <input className="field" required placeholder="District" value={district} onChange={(e) => setDistrict(e.target.value)} />
          <input className="field" type="email" placeholder="Donor Email (optional, private)" value={donorEmail} onChange={(e) => setDonorEmail(e.target.value)} />
          <select className="field" value={initialVerify} onChange={(e) => setInitialVerify(e.target.value as "PENDING" | "VERIFIED")}>
            <option value="PENDING">Verification: Pending</option>
            <option value="VERIFIED">Verification: Verified (Completed)</option>
          </select>
        </div>
        <button type="submit" className="btn-pill mt-3 !px-5 !py-2 !text-xs">
          Save Donation Record
        </button>
      </form>

      <div className="overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="border-b" style={{ borderColor: "var(--border)" }}>
              <th className="py-2">Record ID</th>
              <th className="py-2">Donor</th>
              <th className="py-2">Group</th>
              <th className="py-2">Blood Bank / Location</th>
              <th className="py-2">Date</th>
              <th className="py-2">Verification</th>
              <th className="py-2">Donation Status</th>
              <th className="py-2">Certificate</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => {
              const certReady = canGenerateCertificate(r);
              return (
                <tr key={r.id} className="border-b" style={{ borderColor: "var(--border)" }}>
                  <td className="py-2.5 font-mono font-bold">
                    {r.id}
                  </td>
                  <td className="py-2.5 font-bold">{r.donorName}</td>
                  <td className="py-2.5 font-extrabold text-crimson">{r.bloodGroup}</td>
                  <td className="py-2.5">
                    {r.bloodBankName}
                    <span className="block text-[11px]" style={{ color: "var(--muted)" }}>{r.city}, {r.district}</span>
                  </td>
                  <td className="py-2.5">{r.donationDate}</td>
                  <td className="py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        r.verificationStatus === "VERIFIED"
                          ? "bg-emerald-100 text-emerald-800"
                          : r.verificationStatus === "REJECTED"
                            ? "bg-red-100 text-red-800"
                            : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {r.verificationStatus}
                    </span>
                  </td>
                  <td className="py-2.5">
                    <select
                      className="rounded-lg border px-2 py-1 text-[11px] font-semibold"
                      style={{ borderColor: "var(--border)" }}
                      value={r.donationStatus}
                      onChange={(e) => handleStatusChange(r.id, e.target.value as DonationStatus)}
                    >
                      <option value="PENDING">Pending</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="CANCELLED">Cancelled</option>
                    </select>
                  </td>
                  <td className="py-2.5">
                    {r.verificationStatus === "VERIFIED" && r.donationStatus === "COMPLETED" ? (
                      <div className="flex flex-col gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleCert(r.id, !r.certificateEnabled)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            r.certificateEnabled ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {r.certificateEnabled ? "Enabled" : "Disabled"}
                        </button>
                        {certReady && (
                          <button
                            type="button"
                            onClick={() => setPreviewRecord(r)}
                            className="inline-flex items-center gap-1 text-[10px] font-bold text-crimson hover:underline"
                          >
                            <Award size={11} /> Preview
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px]" style={{ color: "var(--muted)" }}>Requires Verified + Completed</span>
                    )}
                  </td>
                  <td className="py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {r.verificationStatus !== "VERIFIED" && (
                        <button
                          type="button"
                          onClick={() => handleVerify(r.id, "VERIFIED")}
                          className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-800"
                        >
                          <CheckCircle2 size={11} /> Verify
                        </button>
                      )}
                      {r.verificationStatus !== "REJECTED" && (
                        <button
                          type="button"
                          onClick={() => handleVerify(r.id, "REJECTED")}
                          className="inline-flex items-center gap-1 rounded border border-red-300 bg-red-50 px-2 py-1 text-[10px] font-bold text-red-800"
                        >
                          <XCircle size={11} /> Reject
                        </button>
                      )}
                      {r.verificationStatus === "VERIFIED" && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                          <ShieldCheck size={11} /> Verified
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {previewRecord && (
        <DonationCertificateModal record={previewRecord} onClose={() => setPreviewRecord(null)} />
      )}
    </section>
  );
}
