import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Siren,
  HeartHandshake,
  ShieldCheck,
  Clock,
  Users,
  GitCompareArrows,
  ArrowUpRight,
  Droplet,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { BLOOD_GROUPS, BloodGroup, compatibleDonors, compatibleRecipients } from "../lib/blood";

export default function Home() {
  const { t } = useTranslation();
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup>("O-");

  const features = [
    { icon: ShieldCheck, k: "secure" },
    { icon: Clock, k: "available" },
    { icon: Users, k: "network" },
    { icon: GitCompareArrows, k: "matching" },
  ] as const;

  const canDonateTo = compatibleRecipients(selectedGroup);
  const canReceiveFrom = compatibleDonors(selectedGroup);

  return (
    <main>
      <div className="relative isolate overflow-hidden">
        {/* Full-bleed architectural clinical grid + curved crimson wave extending seamlessly behind the floating header */}
        <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden" aria-hidden>
          <svg
            className="absolute inset-x-0 top-0 h-[500px] w-full opacity-85 sm:h-[580px]"
            viewBox="0 0 1440 520"
            preserveAspectRatio="none"
          >
            <path
              d="M0,0 L1440,0 L1440,300 C1180,380 940,220 660,295 C390,365 190,260 0,325 Z"
              fill="var(--banner-wave)"
            />
          </svg>
          <div
            className="absolute inset-0"
            style={{
              backgroundImage:
                "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
              backgroundSize: "36px 36px",
              WebkitMaskImage:
                "radial-gradient(ellipse 95% 80% at 50% 15%, #000 45%, transparent 98%)",
              maskImage:
                "radial-gradient(ellipse 95% 80% at 50% 15%, #000 45%, transparent 98%)",
            }}
          />
          <svg
            className="absolute -end-20 top-14 hidden h-[480px] w-[480px] lg:block"
            viewBox="0 0 480 480"
            fill="none"
          >
            <circle cx="240" cy="240" r="110" stroke="var(--border-strong)" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx="240" cy="240" r="168" stroke="var(--border)" strokeWidth="1" />
            <circle cx="240" cy="240" r="224" stroke="var(--border)" strokeWidth="1" strokeDasharray="2 8" />
            <path
              d="M28 244 H140 L158 214 L178 274 L196 196 L214 268 L230 244 H452"
              stroke="var(--brand)"
              strokeOpacity="0.22"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <section className="mx-auto max-w-6xl px-5 pb-12 pt-24 sm:px-6 sm:pt-28 lg:pt-32">
        <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          {/* Editorial Hero Column */}
          <div className="text-center lg:text-start">
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold text-crimson"
              style={{ background: "var(--card)", borderColor: "var(--border)" }}
            >
              <span className="h-2 w-2 rounded-full bg-crimson" aria-hidden />
              {t("home.badge")}
            </span>

            <h1 className="mt-5 text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.03em] sm:text-6xl lg:text-[4rem]">
              {t("home.h1a")}
              <br />
              {t("home.h1b")}
              <br />
              <span className="text-crimson">{t("home.h1c")}</span>
            </h1>

            <p
              className="mx-auto mt-5 max-w-xl text-[16px] leading-relaxed lg:mx-0"
              style={{ color: "var(--muted)" }}
            >
              {t("home.sub")}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link to="/request" className="btn-pill">
                <Siren size={17} aria-hidden /> {t("home.needBlood")}
              </Link>
              <Link to="/donate" className="btn-secondary">
                <HeartHandshake size={17} className="text-crimson" aria-hidden /> {t("home.wantDonate")}
              </Link>
            </div>

            <div
              className="mt-7 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold lg:justify-start"
              data-no-read="true"
            >
              {[
                { to: "/dashboard", label: t("sidebar.dashboard") },
                { to: "/donors", label: t("sidebar.donors") },
                { to: "/map", label: t("sidebar.map") },
                { to: "/camps", label: t("sidebar.camps") },
                { to: "/donation-history", label: "Donation History" },
                { to: "/assistant", label: t("sidebar.assistant") },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border px-3.5 py-1 hover:border-crimson/50 hover:bg-crimson-soft/50"
                  style={{ borderColor: "var(--border)", background: "var(--card)" }}
                >
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Interactive Compatibility Explorer */}
          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Droplet size={18} strokeWidth={2} className="shrink-0 text-crimson" aria-hidden />
                <div>
                  <h2 className="text-sm font-extrabold">{t("home.features.matching.t")}</h2>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    {t("home.features.matching.d")}
                  </p>
                </div>
              </div>
              <span className="tabular-nums rounded-full bg-crimson-soft px-3 py-1 text-xs font-extrabold text-crimson">
                {selectedGroup}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2" role="radiogroup" aria-label={t("request.group")}>
              {BLOOD_GROUPS.map((g) => {
                const active = selectedGroup === g;
                return (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedGroup(g)}
                    className={`tabular-nums min-h-[44px] rounded-[12px] border text-sm font-extrabold active:scale-95 ${
                      active ? "border-crimson bg-crimson text-white shadow-pill" : "hover:border-crimson/60"
                    }`}
                    style={{
                      ...(active ? {} : { background: "var(--input)", borderColor: "var(--border)", color: "var(--ink)" }),
                      transitionProperty: "transform, background-color, border-color",
                      transitionDuration: "150ms",
                      transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
                    }}
                  >
                    {g}
                  </button>
                );
              })}
            </div>

            <div className="card-inset mt-4 space-y-3 p-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                    Can Donate To ({selectedGroup} donor)
                  </p>
                  {canDonateTo.length === 8 && (
                    <span className="rounded-full bg-crimson-soft px-2 py-0.5 text-[10px] font-extrabold text-crimson">
                      Universal Donor
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {canDonateTo.map((cg) => (
                    <span
                      key={`to-${cg}`}
                      className={`tabular-nums rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        cg === selectedGroup ? "bg-crimson text-white" : "border"
                      }`}
                      style={cg === selectedGroup ? undefined : { background: "var(--card)", borderColor: "var(--border-strong)" }}
                    >
                      {cg}
                    </span>
                  ))}
                </div>
              </div>

              <div className="border-t pt-3" style={{ borderColor: "var(--border)" }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold" style={{ color: "var(--muted)" }}>
                    {t("request.compatible")} ({selectedGroup} patient)
                  </p>
                  {canReceiveFrom.length === 8 && (
                    <span className="rounded-full bg-crimson-soft px-2 py-0.5 text-[10px] font-extrabold text-crimson">
                      Universal Recipient
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {canReceiveFrom.map((cg) => (
                    <span
                      key={`from-${cg}`}
                      className={`tabular-nums rounded-full px-2.5 py-0.5 text-xs font-extrabold ${
                        cg === selectedGroup ? "bg-crimson text-white" : "border"
                      }`}
                      style={cg === selectedGroup ? undefined : { background: "var(--card)", borderColor: "var(--border-strong)" }}
                    >
                      {cg}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                <Link
                  to={`/donors?group=${encodeURIComponent(selectedGroup)}`}
                  className="inline-flex items-center gap-1 text-xs font-bold text-crimson hover:underline"
                >
                  {t("nav.donors")} ({selectedGroup}) <ArrowUpRight size={13} aria-hidden />
                </Link>
                <Link to="/availability" className="inline-flex items-center gap-1 text-xs font-bold text-crimson hover:underline">
                  {t("sidebar.availability")} <ArrowUpRight size={13} aria-hidden />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Architectural 4-Pillar Trust Strip */}
        <div
          className="card mt-12 grid divide-y overflow-hidden sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x"
          style={{ borderColor: "var(--border)" }}
        >
          {features.map(({ icon: Icon, k }) => (
            <div key={k} className="flex items-start gap-3.5 p-5 sm:p-6">
              <Icon size={20} strokeWidth={1.9} className="mt-0.5 shrink-0 text-crimson" aria-hidden />
              <div>
                <h3 className="text-[14px] font-extrabold">{t(`home.features.${k}.t`)}</h3>
                <p className="mt-1 text-[13px] leading-snug" style={{ color: "var(--muted)" }}>
                  {t(`home.features.${k}.d`)}
                </p>
              </div>
            </div>
          ))}
        </div>
        </section>
      </div>
    </main>
  );
}
