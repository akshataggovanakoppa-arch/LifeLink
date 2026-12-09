import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import PageBanner from "../components/PageBanner";

export default function HowItWorks() {
  const { t } = useTranslation();
  const steps = [
    { n: "1", title: t("tracker.stages.SUBMITTED"), desc: t("request.sub") },
    { n: "2", title: t("tracker.stages.SOURCE_IDENTIFIED"), desc: t("donorCircle.sub") },
    { n: "3", title: t("tracker.stages.BLOOD_BANK_CONFIRMED"), desc: t("tracker.sub") },
    { n: "4", title: t("tracker.stages.FULFILLED"), desc: t("donate.next3") },
  ];

  return (
    <main>
      <PageBanner title={t("howItWorks.title")} subtitle={t("howItWorks.sub")} />
      <div className="mx-auto -mt-8 max-w-5xl px-6">
        <div
          className="card grid divide-y overflow-hidden sm:grid-cols-2 sm:divide-x sm:divide-y-0"
          style={{ borderColor: "var(--border)" }}
        >
          {steps.map((s) => (
            <div key={s.n} className="border-b p-6 last:border-b-0 sm:p-7 sm:[&:nth-last-child(-n+2)]:border-b-0" style={{ borderColor: "var(--border)" }}>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-crimson-soft text-xs font-extrabold text-crimson tabular-nums">
                0{s.n}
              </span>
              <h2 className="mt-3.5 text-lg font-extrabold">{s.title}</h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap justify-center gap-3 px-6">
        <Link to="/request" className="btn-pill">{t("nav.request")}</Link>
        <Link to="/donate" className="btn-secondary">{t("nav.donate")}</Link>
      </div>
    </main>
  );
}
