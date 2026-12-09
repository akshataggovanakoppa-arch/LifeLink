import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import Logo from "./Logo";

export default function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="mt-16 border-t px-6 pb-24 pt-10 print:hidden lg:pb-12" style={{ borderColor: "var(--border)" }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Logo />
          <div className="flex flex-wrap gap-4 pt-1 text-xs font-semibold" style={{ color: "var(--muted)" }}>
            <Link to="/about" className="hover:text-crimson">{t("nav.about")}</Link>
            <Link to="/how-it-works" className="hover:text-crimson">{t("nav.how")}</Link>
            <Link to="/donation-history" className="hover:text-crimson">Donation History</Link>
            <Link to="/eligibility" className="hover:text-crimson">{t("sidebar.eligibility")}</Link>
          </div>
        </div>
        <p className="max-w-xl text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
          {t("footer.disclaimer")}
        </p>
      </div>
    </footer>
  );
}
