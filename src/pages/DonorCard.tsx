import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import QRCode from "qrcode";
import { ShieldCheck, CreditCard } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch, PUBLIC_WEB_ORIGIN } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface CardData {
  donorCode: string;
  fullName?: string;
  displayInitials?: string;
  bloodGroup: string;
  verified: boolean;
  registeredAt: string;
  city?: string;
  state?: string;
  privacyNote?: string;
}

export default function DonorCard() {
  const { t } = useTranslation();
  const { donorCode } = useParams();
  const { user } = useAuth();
  const [card, setCard] = useState<CardData | null>(null);
  const [qrUrl, setQrUrl] = useState<string>("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (donorCode) {
      apiFetch<{ verification: CardData }>(`/api/donors/verify/${donorCode}`)
        .then((res) => setCard(res.verification))
        .catch((e) => setError((e as Error).message));
    } else if (user) {
      apiFetch<{ card: CardData }>("/api/donors/me/card")
        .then((res) => setCard(res.card))
        .catch((e) => setError((e as Error).message));
    }
  }, [donorCode, user]);

  useEffect(() => {
    if (!card?.donorCode) return;
    const verifyHref = `${PUBLIC_WEB_ORIGIN}/verify/${card.donorCode}`;
    QRCode.toDataURL(verifyHref, { width: 180, margin: 1 }).then(setQrUrl).catch(() => {});
  }, [card?.donorCode]);

  return (
    <main>
      <PageBanner
        title={donorCode ? t("donorCard.verifyTitle") : t("donorCard.title")}
        subtitle={donorCode ? t("donorCard.verifySub") : t("donorCard.sub")}
      />

      <div className="mx-auto -mt-8 max-w-xl px-6">
        {!donorCode && !user && (
          <div className="card p-6 text-center">
            <p className="text-sm font-semibold">{t("common.loginRequired")}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-3">
              <Link to="/auth?next=/donor-card" className="btn-pill">{t("nav.login")}</Link>
              <Link to="/verify/LL-D1001" className="btn-secondary">
                {t("donorCard.preview")} (LL-D1001)
              </Link>
            </div>
          </div>
        )}

        {error && <div className="card p-5 text-center text-sm font-bold text-red-700">{error}</div>}

        {card && (
          <div className="card overflow-hidden p-0">
            <div className="flex items-center justify-between bg-crimson px-6 py-4 text-white">
              <div className="flex items-center gap-2 font-extrabold">
                <CreditCard size={18} /> {t("brand.name")} — {t("brand.tag")}
              </div>
              <span className="rounded-full bg-white/20 px-3 py-0.5 text-xs font-bold">
                {card.verified ? t("common.verified") : t("common.pendingVerification")}
              </span>
            </div>

            <div className="flex flex-col items-center justify-between gap-6 p-6 sm:flex-row">
              <div className="space-y-2 text-center sm:text-start">
                <p className="text-xs font-bold uppercase tracking-wider tabular-nums" style={{ color: "var(--muted)" }}>
                  {t("donate.donorId")}: {card.donorCode}
                </p>
                <h2 className="text-2xl font-extrabold">{card.fullName || card.displayInitials}</h2>
                <div className="inline-flex items-center gap-2 rounded-full bg-crimson-soft px-4 py-1 text-sm font-extrabold text-crimson tabular-nums">
                  {t("common.bloodGroup")}: {card.bloodGroup}
                </div>
                <p className="text-xs tabular-nums" style={{ color: "var(--muted)" }}>
                  {new Date(card.registeredAt).toLocaleDateString()}
                  {card.city ? ` · ${card.city}, ${card.state}` : ""}
                </p>
                {card.verified && (
                  <p className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <ShieldCheck size={14} /> {t("common.verified")}
                  </p>
                )}
              </div>

              {qrUrl && (
                <div className="shrink-0 rounded-2xl border bg-white p-2.5 text-center">
                  <img src={qrUrl} alt={`QR verification for ${card.donorCode}`} className="h-32 w-32" />
                  <p className="mt-1 text-[10px] font-bold text-gray-600">{t("donorCard.scan")}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
