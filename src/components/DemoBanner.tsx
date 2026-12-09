import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getLanguageMeta } from "../i18n";

export default function DemoBanner() {
  const { i18n } = useTranslation();
  const meta = getLanguageMeta(i18n.language || i18n.resolvedLanguage || "en");
  if (meta.coverage === "full") return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-[76px] z-30 flex justify-center px-4 print:hidden"
      data-no-read="true"
    >
      <span
        className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur-md"
        style={{ background: "var(--glass)", borderColor: "var(--border)", color: "var(--ink)" }}
      >
        <Info size={13} className="shrink-0 text-crimson" aria-hidden />
        <span>
          {meta.coverage === "core"
            ? `${meta.englishName}: Core UI translated; unavailable sections are explicitly marked.`
            : `${meta.englishName}: Translations unavailable (never substituted with English).`}
        </span>
      </span>
    </div>
  );
}
