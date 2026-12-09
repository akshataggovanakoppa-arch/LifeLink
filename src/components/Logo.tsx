import { Droplet } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

export function DropMark({ size = 44 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-full bg-crimson text-white shadow-pill"
      style={{ width: size, height: size }}
    >
      <Droplet size={size * 0.5} fill="currentColor" strokeWidth={0} />
    </span>
  );
}

export default function Logo() {
  const { t } = useTranslation();
  return (
    <Link to="/" className="flex items-center gap-3" aria-label="LifeLink Blood Connect">
      <DropMark />
      <span className="leading-tight">
        <span className="block text-[20px] font-extrabold tracking-tight">{t("brand.name")}</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.25em] text-crimson">
          {t("brand.tag")}
        </span>
      </span>
    </Link>
  );
}
