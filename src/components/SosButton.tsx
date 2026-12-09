import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Siren } from "lucide-react";
import { useTranslation } from "react-i18next";

// Desktop quick-escape emergency CTA shown after scrolling down inner pages (Navbar holds the top sticky CTA; MobileTabBar holds mobile SOS).
export default function SosButton() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 240);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);

  if (pathname === "/" || pathname === "/request" || !scrolled) return null;

  return (
    <Link
      to="/request"
      aria-label={t("nav.request")}
      className="fixed bottom-6 end-6 z-40 hidden items-center justify-center gap-2 rounded-full bg-crimson px-5 py-3 text-white shadow-pill active:scale-95 print:hidden lg:inline-flex"
      style={{
        transitionProperty: "transform, background-color, box-shadow",
        transitionDuration: "160ms",
        transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      <Siren size={19} aria-hidden />
      <span className="text-sm font-extrabold tracking-wide">{t("sos.label")}</span>
    </Link>
  );
}
