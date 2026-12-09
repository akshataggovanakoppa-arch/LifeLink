import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { Award, Building2, Calendar, CheckCircle2, MapPin, Search, ShieldCheck, UserCheck } from "lucide-react";
import PageBanner from "../components/PageBanner";
import DonationCertificateModal from "../components/DonationCertificateModal";
import { useAuth } from "../context/AuthContext";
import { BLOOD_GROUPS } from "../../shared/blood";
import {
  DonationHistoryRecord,
  canGenerateCertificate,
  fetchPublicDonationsApi,
  findVerifiedCertificate,
  verifyCertificateApi,
} from "../lib/donationHistory";

export default function DonationHistory() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const [records, setRecords] = useState<DonationHistoryRecord[]>([]);
  const [totalVerifiedCount, setTotalVerifiedCount] = useState(0);
  const [myPendingRecords, setMyPendingRecords] = useState<DonationHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [city, setCity] = useState("");
  const [donationDate, setDonationDate] = useState("");
  const [mineOnly, setMineOnly] = useState(false);
  const [verifyInput, setVerifyInput] = useState(searchParams.get("verify") || "");
  const [verifyRemoteMatch, setVerifyRemoteMatch] = useState<DonationHistoryRecord | null>(null);
  const [previewRecord, setPreviewRecord] = useState<DonationHistoryRecord | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchPublicDonationsApi({ query, bloodGroup, city, donationDate, mineOnly })
      .then((res) => {
        if (!active) return;
        setRecords(res.records);
        setTotalVerifiedCount(res.totalVerifiedCount);
        setMyPendingRecords(res.myPending || []);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query, bloodGroup, city, donationDate, mineOnly, user?.id]);

  useEffect(() => {
    const code = searchParams.get("verify");
    if (!code) return;
    setVerifyInput(code);
    verifyCertificateApi(code)
      .then((res) => {
        setVerifyRemoteMatch(res.record);
        setPreviewRecord(res.record);
      })
      .catch(() => {});
  }, [searchParams]);

  useEffect(() => {
    const code = verifyInput.trim();
    if (!code) {
      setVerifyRemoteMatch(null);
      return;
    }
    const localHit = findVerifiedCertificate(records, code);
    if (localHit) {
      setVerifyRemoteMatch(localHit);
      return;
    }
    let active = true;
    const t = window.setTimeout(() => {
      verifyCertificateApi(code)
        .then((res) => {
          if (active) setVerifyRemoteMatch(res.record);
        })
        .catch(() => {
          if (active) setVerifyRemoteMatch(null);
        });
    }, 220);
    return () => {
      active = false;
      window.clearTimeout(t);
    };
  }, [verifyInput, records]);

  const verifiedCompleted = records;
  const verifyLookupResult = verifyRemoteMatch;

  return (
    <main>
      <PageBanner
        title="Donation History & Certificates"
        subtitle="Verified, completed voluntary blood donations. Registered-only donors and unverified entries are excluded."
      />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        {/* Top Metrics & Certificate Verification Lookup */}
        <div className="grid gap-4 md:grid-cols-[260px_1fr]">
          <div className="card flex flex-col justify-center p-5 text-center">
            <span className="mx-auto icon-chip mb-2"><CheckCircle2 size={20} /></span>
            <p className="text-3xl font-extrabold text-crimson tabular-nums">{totalVerifiedCount}</p>
            <p className="mt-1 text-xs font-bold" style={{ color: "var(--muted)" }}>
              Total Verified Donations
            </p>
          </div>

          <div className="card flex flex-col justify-center gap-3 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold">
                <ShieldCheck size={16} className="text-crimson" /> Verify a Certificate ID or Verification ID
              </h2>
              {user && ["ADMIN", "BLOOD_BANK"].includes(user.role) && (
                <Link
                  to={user.role === "ADMIN" ? "/admin" : "/blood-bank"}
                  className="text-xs font-bold text-crimson hover:underline"
                >
                  Manage &amp; Verify Donations &rarr;
                </Link>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <input
                className="field flex-1"
                placeholder="Enter Certificate ID (e.g. CERT-LL-1001-2026) or Verification ID (e.g. VER-LL-8A41C9)"
                value={verifyInput}
                onChange={(e) => setVerifyInput(e.target.value)}
              />
            </div>
            {verifyInput.trim() && (
              verifyLookupResult ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                  <span>
                    <strong>Valid Verified Record:</strong> {verifyLookupResult.donorName} ({verifyLookupResult.bloodGroup}) — {verifyLookupResult.donationDate} at {verifyLookupResult.bloodBankName}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewRecord(verifyLookupResult)}
                    className="font-bold text-crimson underline"
                  >
                    Preview Certificate
                  </button>
                </div>
              ) : (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                  No verified completed certificate matches &ldquo;{verifyInput}&rdquo;.
                </p>
              )
            )}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="card space-y-3 p-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <input
                className="field"
                placeholder="Search donor name, hospital, or ID..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
            <select className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)}>
              <option value="">All Blood Groups</option>
              {BLOOD_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
            <input
              className="field"
              placeholder="Filter by city or district..."
              value={city}
              onChange={(e) => setCity(e.target.value)}
            />
            <input
              type="date"
              className="field"
              aria-label="Filter by donation date"
              value={donationDate}
              onChange={(e) => setDonationDate(e.target.value)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              {user && (
                <label className="flex cursor-pointer items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-[#C0161F]"
                    checked={mineOnly}
                    onChange={(e) => setMineOnly(e.target.checked)}
                  />
                  <UserCheck size={14} className="text-crimson" /> Show my donation history only
                </label>
              )}
              {(query || bloodGroup || city || donationDate || mineOnly) && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setBloodGroup("");
                    setCity("");
                    setDonationDate("");
                    setMineOnly(false);
                  }}
                  className="font-bold text-crimson hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
            <p style={{ color: "var(--muted)" }}>
              Showing <strong>{verifiedCompleted.length}</strong> verified completed donation(s) · Personal contact details protected
            </p>
          </div>
        </div>

        {/* Private status notice for logged-in donor's unverified/pending records */}
        {myPendingRecords.length > 0 && (
          <div className="card border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
            <p className="font-extrabold">Your Pending / Unverified Donation Records ({myPendingRecords.length})</p>
            <p className="mt-1">
              These records are not listed in the public Completed Donation History and cannot generate certificates until verified by an authorized admin or blood bank:
            </p>
            <ul className="mt-2 space-y-1">
              {myPendingRecords.map((r) => (
                <li key={r.id}>
                  <strong>{r.id}</strong> — {r.donationDate} at {r.bloodBankName} (Verification: <strong>{r.verificationStatus}</strong>, Status: <strong>{r.donationStatus}</strong>)
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Completed & Verified Donation Records */}
        {loading ? (
          <div className="card p-8 text-center text-sm" style={{ color: "var(--muted)" }}>
            Loading verified donation history...
          </div>
        ) : verifiedCompleted.length === 0 ? (
          <div className="card p-8 text-center text-sm" style={{ color: "var(--muted)" }}>
            <Search className="mx-auto mb-2 text-crimson" size={24} />
            No verified completed donation records match the current filters.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {verifiedCompleted.map((rec) => {
              const certAllowed = canGenerateCertificate(rec);
              return (
                <article key={rec.id} className="card flex flex-col justify-between p-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-crimson text-sm font-extrabold text-white">
                          {rec.bloodGroup}
                        </span>
                        <div>
                          <h3 className="text-lg font-extrabold">{rec.donorName}</h3>
                          <p className="font-mono text-xs" style={{ color: "var(--muted)" }}>
                            Record ID: {rec.id}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-bold text-emerald-800">
                          <CheckCircle2 size={11} /> Completed · Verified
                        </span>
                      </div>
                    </div>

                    <dl className="mt-4 space-y-1.5 text-xs">
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="shrink-0 text-crimson" />
                        <span>{rec.city}, {rec.district}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar size={14} className="shrink-0 text-crimson" />
                        <span>Donated on: <strong>{rec.donationDate}</strong></span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Building2 size={14} className="shrink-0 text-crimson" />
                        <span>{rec.bloodBankName}</span>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t pt-4" style={{ borderColor: "var(--border)" }}>
                    {certAllowed ? (
                      <>
                        <span className="font-mono text-[11px]" style={{ color: "var(--muted)" }}>
                          Cert: {rec.certificateId}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewRecord(rec)}
                          className="btn-pill !px-4 !py-2 !text-xs"
                        >
                          <Award size={14} /> Preview &amp; Download Certificate
                        </button>
                      </>
                    ) : (
                      <span className="text-xs font-semibold" style={{ color: "var(--muted)" }}>
                        Certificate generation disabled by administrator
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {previewRecord && (
        <DonationCertificateModal record={previewRecord} onClose={() => setPreviewRecord(null)} />
      )}
    </main>
  );
}
