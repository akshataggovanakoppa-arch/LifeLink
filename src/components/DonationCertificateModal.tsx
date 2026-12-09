import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, Share2, ShieldCheck, X } from "lucide-react";
import { DropMark } from "./Logo";
import { DonationHistoryRecord } from "../lib/donationHistory";
import { downloadCertificatePdf } from "../lib/certificatePdf";

interface Props {
  record: DonationHistoryRecord;
  onClose: () => void;
}

export default function DonationCertificateModal({ record, onClose }: Props) {
  const [qrUrl, setQrUrl] = useState("");
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const verificationCode = record.certificateVerificationId || record.certificateId || record.id;
  const verifyLink = `${window.location.origin}/donation-history?verify=${encodeURIComponent(verificationCode)}`;

  useEffect(() => {
    QRCode.toDataURL(verifyLink, { width: 140, margin: 1, color: { dark: "#1A1D21", light: "#FFFFFF" } })
      .then(setQrUrl)
      .catch(() => {});
  }, [verifyLink]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCertificatePdf(record);
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const shareText = `${record.donorName} received a LifeLink Certificate of Appreciation (${record.certificateId}) for blood group ${record.bloodGroup} donation on ${record.donationDate} at ${record.bloodBankName}. Verification ID: ${verificationCode}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: "LifeLink — Certificate of Appreciation",
          text: shareText,
          url: verifyLink,
        });
        setShareMsg("Certificate shared successfully.");
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText}\nVerify: ${verifyLink}`);
        setShareMsg("Certificate details and verification link copied to clipboard.");
      }
    } catch {
      /* user cancelled share */
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm print:static print:bg-white print:p-0">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-[24px] bg-white p-5 text-[#1A1D21] shadow-2xl print:max-h-none print:overflow-visible print:rounded-none print:p-0 print:shadow-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h2 className="text-lg font-extrabold">Certificate Preview (Print-Ready A4)</h2>
            <p className="text-xs text-gray-500 tabular-nums">
              Certificate ID: {record.certificateId} · Verification ID: {record.certificateVerificationId}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button onClick={handleDownload} disabled={downloading} className="btn-pill !min-h-[40px] !px-4 !py-2 !text-xs">
              <Download size={14} aria-hidden /> {downloading ? "Generating PDF..." : "Download PDF"}
            </button>
            <button
              onClick={() => window.print()}
              className="btn-secondary !min-h-[40px] !px-4 !py-2 !text-xs !border-gray-300 !bg-white !text-[#1A1D21]"
            >
              <Printer size={14} aria-hidden /> Print Certificate
            </button>
            <button
              onClick={handleShare}
              className="btn-secondary !min-h-[40px] !px-4 !py-2 !text-xs !border-gray-300 !bg-white !text-[#1A1D21]"
            >
              <Share2 size={14} aria-hidden /> Share
            </button>
            <button
              onClick={onClose}
              aria-label="Close preview"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-gray-300 hover:bg-gray-100"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {shareMsg && (
          <div className="mb-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 print:hidden">
            {shareMsg}
          </div>
        )}

        {/* Archival Ivory A4 Landscape Certificate Sheet */}
        <div
          id="printable-certificate"
          className="relative mx-auto aspect-[297/210] w-full bg-[#FCFBF8] p-3.5 text-[#1A1D21] shadow-inner print:shadow-none sm:p-5"
        >
          {/* Outer Burgundy Frame */}
          <div className="relative flex h-full w-full flex-col justify-between border-[2px] border-[#8E1018] p-1.5">
            {/* Corner ornaments on inner champagne-gold hairline frame */}
            <div className="relative flex h-full w-full flex-col justify-between border border-[#B59449] px-6 py-5 sm:px-9 sm:py-6">
              <span className="pointer-events-none absolute -start-px -top-px h-4 w-4 border-s-2 border-t-2 border-[#8E1018]" aria-hidden />
              <span className="pointer-events-none absolute -end-px -top-px h-4 w-4 border-e-2 border-t-2 border-[#8E1018]" aria-hidden />
              <span className="pointer-events-none absolute -bottom-px -start-px h-4 w-4 border-b-2 border-s-2 border-[#8E1018]" aria-hidden />
              <span className="pointer-events-none absolute -bottom-px -end-px h-4 w-4 border-b-2 border-e-2 border-[#8E1018]" aria-hidden />

              {/* Institutional Masthead */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5DEC9] pb-3.5">
                <div className="flex items-center gap-3">
                  <DropMark size={36} />
                  <div>
                    <p className="text-lg font-extrabold leading-none tracking-tight text-[#1A1D21]">LifeLink</p>
                    <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.24em] text-[#8E1018]">
                      Blood Connect · Voluntary Donor Registry
                    </p>
                  </div>
                </div>
                <div className="text-right text-[10.5px] leading-snug text-gray-600 tabular-nums">
                  <p className="font-bold text-[#1A1D21]">Certificate No: {record.certificateId}</p>
                  <p>
                    Verification ID: <span className="font-mono font-bold text-[#8E1018]">{record.certificateVerificationId}</span>
                  </p>
                  <p>Record Ref: {record.id}</p>
                </div>
              </div>

              {/* Editorial Centerpiece */}
              <div className="my-auto py-2 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#9A7B38]">
                  Official Recognition of Voluntary Blood Donation
                </p>
                <h1 className="mt-1.5 font-serif text-3xl font-bold tracking-tight text-[#8E1018] sm:text-[2.55rem]">
                  Certificate of Appreciation
                </h1>
                <div className="mx-auto mt-2.5 h-[1px] w-28 bg-[#B59449]" />

                <p className="mt-3 text-xs font-medium italic text-gray-500 sm:text-[13px]">
                  This certificate is proudly presented to
                </p>
                <p className="mx-auto mt-1.5 inline-block border-b border-[#8E1018]/65 px-10 pb-1 font-serif text-2xl font-bold tracking-tight text-[#1A1D21] sm:text-4xl">
                  {record.donorName}
                </p>
                <p className="mx-auto mt-3 max-w-lg text-xs leading-relaxed text-gray-700 sm:text-[13.5px]">
                  Thank you for your valuable contribution. Your kindness helps save lives.
                </p>

                {/* Architectural Hairline Ledger */}
                <div className="mt-4 grid grid-cols-2 divide-y divide-[#E5DEC9] border-y border-[#E5DEC9] py-2.5 text-center sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                  <div className="px-2 py-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-500">Blood Group</p>
                    <p className="mt-1 text-base font-extrabold text-[#8E1018] tabular-nums">{record.bloodGroup}</p>
                  </div>
                  <div className="px-2 py-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-500">Donation Date</p>
                    <p className="mt-1 text-xs font-bold text-[#1A1D21] tabular-nums sm:text-sm">{record.donationDate}</p>
                  </div>
                  <div className="px-2 py-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-500">Blood Bank / Hospital</p>
                    <p className="mt-1 text-xs font-bold leading-snug text-[#1A1D21]">{record.bloodBankName}</p>
                  </div>
                  <div className="px-2 py-1">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-gray-500">City &amp; District</p>
                    <p className="mt-1 text-xs font-bold leading-snug text-[#1A1D21]">{record.city}, {record.district}</p>
                  </div>
                </div>
              </div>

              {/* 3-Column Institutional Footer: QR | Embossed Guilloche Seal | Authorized Signatory */}
              <div className="grid grid-cols-3 items-end gap-3 pt-1">
                <div className="flex items-center gap-2.5">
                  {qrUrl && (
                    <img
                      src={qrUrl}
                      alt="Certificate verification QR"
                      className="h-14 w-14 shrink-0 border border-[#E5DEC9] bg-white p-1 sm:h-16 sm:w-16"
                    />
                  )}
                  <div className="text-[9.5px] leading-tight text-gray-600 tabular-nums">
                    <p className="inline-flex items-center gap-1 font-bold text-emerald-800">
                      <ShieldCheck size={11} aria-hidden /> Verified Completion
                    </p>
                    <p className="mt-0.5 font-mono text-[9.5px]">{record.certificateVerificationId}</p>
                    {record.verifiedAt && (
                      <p className="mt-0.5 text-gray-500">
                        Issued {new Date(record.verifiedAt).toLocaleDateString()}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex justify-center">
                  <img
                    src="/images/lifelink-seal.jpg"
                    alt="Official LifeLink institutional crest seal"
                    className="h-20 w-20 rounded-full object-contain mix-blend-multiply sm:h-24 sm:w-24"
                  />
                </div>

                <div className="flex flex-col items-end text-center">
                  <div className="w-full max-w-[210px]">
                    <p className="pb-1 font-serif text-sm italic text-[#8E1018]/90">
                      {record.verifiedBy || "Authorized Verification Officer"}
                    </p>
                    <div className="border-t border-[#8E1018]/55 pt-1">
                      <p className="text-[11px] font-bold text-[#1A1D21]">
                        {record.verifiedBy || "Authorized Verification Officer"}
                      </p>
                      <p className="text-[9.5px] text-gray-500">Authorized Blood Bank Signatory</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
