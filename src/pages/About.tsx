import { useTranslation } from "react-i18next";
import { ShieldCheck, HeartHandshake, Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import PageBanner from "../components/PageBanner";

export default function About() {
  const { t } = useTranslation();
  return (
    <main>
      <PageBanner title={t("about.title")} subtitle={t("about.sub")} />
      <div className="mx-auto -mt-8 max-w-5xl px-6">
        <div
          className="card grid divide-y overflow-hidden md:grid-cols-3 md:divide-x md:divide-y-0"
          style={{ borderColor: "var(--border)" }}
        >
          {[
            { icon: HeartHandshake, title: t("home.features.network.t"), desc: t("home.features.network.d") },
            { icon: ShieldCheck, title: t("home.features.secure.t"), desc: t("home.features.secure.d") },
            { icon: Building2, title: t("home.features.matching.t"), desc: t("home.features.matching.d") },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="p-6 sm:p-7">
              <Icon size={22} strokeWidth={1.85} className="text-crimson" aria-hidden />
              <h2 className="mt-4 text-lg font-extrabold">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{desc}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-8 flex justify-center gap-3 px-6">
        <Link to="/dashboard" className="btn-pill">{t("sidebar.dashboard")}</Link>
        <Link to="/donors" className="btn-secondary">{t("nav.donors")}</Link>
      </div>
    </main>
  );
}
