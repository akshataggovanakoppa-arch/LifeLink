import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Award, Droplet, HandHelping, HeartPulse, Megaphone, Printer, ShieldAlert, Users } from "lucide-react";
import { Link } from "react-router-dom";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { BADGE_CATALOG } from "../lib/blood";
import { useAuth } from "../context/AuthContext";

interface AchievementItem {
  id: string;
  badgeCode: string;
  title: string;
  certificateCode: string;
  awardedAt: string;
}

const BADGE_ICONS: Record<string, typeof Award> = {
  FIRST_HERO: Droplet,
  LIFE_SAVER: HeartPulse,
  COMMUNITY_CHAMPION: Users,
  VOLUNTEER_STAR: HandHelping,
  AMBASSADOR: Megaphone,
};

export default function HemoHeroes() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [earned, setEarned] = useState<AchievementItem[]>([]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ achievements: AchievementItem[] }>("/api/donors/me/card")
      .then((res) => setEarned(res.achievements))
      .catch(() => {});
  }, [user]);

  return (
    <main>
      <PageBanner title={t("hemoHeroes.title")} subtitle={t("hemoHeroes.sub")} />

      <div className="mx-auto -mt-8 max-w-5xl space-y-6 px-6">
        <div className="flex gap-3 rounded-[24px] border p-4 text-xs" style={{ borderColor: "var(--border-strong)", background: "var(--brand-soft)", color: "var(--ink)" }}>
          <ShieldAlert size={18} className="shrink-0 text-crimson" />
          <p>{t("hemoHeroes.safeReminder")}</p>
        </div>

        {!user && (
          <div className="card p-6 text-center text-sm">
            {t("common.loginRequired")}
            <div className="mt-3"><Link to="/auth?next=/hemo-heroes" className="btn-pill">{t("nav.login")}</Link></div>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BADGE_CATALOG.map((b) => {
            const match = earned.find((e) => e.badgeCode === b.code);
            const Icon = BADGE_ICONS[b.code] || Award;
            return (
              <div
                key={b.code}
                className="card flex flex-col justify-between p-6"
                style={{
                  opacity: match ? 1 : 0.78,
                  borderColor: match ? "var(--brand)" : "var(--border)",
                }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <Icon size={22} strokeWidth={1.85} className={match ? "text-crimson" : ""} style={match ? undefined : { color: "var(--muted)" }} aria-hidden />
                    <span
                      className={`rounded-full px-3 py-0.5 text-[10px] font-bold ${
                        match ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : ""
                      }`}
                      style={match ? undefined : { background: "var(--input)", color: "var(--muted)" }}
                    >
                      {match ? t("common.verified") : t("common.pendingVerification")}
                    </span>
                  </div>
                  <h2 className="mt-4 text-base font-extrabold">{b.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>{b.description}</p>
                </div>

                {match && (
                  <div className="mt-4 border-t pt-3 text-xs" style={{ borderColor: "var(--border)" }}>
                    <p className="font-mono text-[11px] tabular-nums">{match.certificateCode}</p>
                    <button
                      onClick={() => window.print()}
                      className="mt-2 inline-flex min-h-[34px] items-center gap-1.5 font-bold text-crimson hover:underline"
                    >
                      <Printer size={13} /> {t("hemoHeroes.printCert")}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </main>
  );
}
