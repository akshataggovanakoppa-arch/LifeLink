import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGE_COUNTRY_ORDER, LANGUAGES, getLanguageMeta } from "../i18n";

// Clean single-column dropdown segregated by country & region (India listed first).
export default function LanguageSelect() {
  const { i18n, t } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const currentCode = (i18n.language || i18n.resolvedLanguage || "en").split("-")[0];
  const activeMeta = getLanguageMeta(currentCode);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const selectLanguage = (code: string) => {
    i18n.changeLanguage(code);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative" data-no-read="true">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("nav.language")}
        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition-[background-color,border-color] hover:bg-crimson-soft"
        style={{ borderColor: "var(--border)" }}
      >
        <Globe size={15} className="shrink-0 text-crimson" aria-hidden />
        <span className="max-w-[7rem] truncate">{activeMeta.nativeName}</span>
        <ChevronDown
          size={14}
          aria-hidden
          className={`shrink-0 opacity-70 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t("nav.language")}
          className="card absolute start-0 top-12 z-50 max-h-80 w-64 overflow-y-auto py-1.5 sm:start-auto sm:end-0 sm:w-72"
        >
          {LANGUAGE_COUNTRY_ORDER.map(({ country, regions }, cIdx) => (
            <div key={country} className={cIdx > 0 ? "mt-1.5 border-t pt-1.5" : ""} style={{ borderColor: "var(--border)" }}>
              <div className="px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-crimson">
                {country}
              </div>

              {regions.map((region) => {
                const items = LANGUAGES.filter((l) => l.country === country && l.region === region);
                if (items.length === 0) return null;
                return (
                  <div key={region} className="mt-0.5">
                    <div className="px-3 py-1 text-[11px] font-bold" style={{ color: "var(--muted)" }}>
                      {region}
                    </div>
                    <div className="flex flex-col">
                      {items.map((lang) => {
                        const selected = lang.code === currentCode;
                        return (
                          <button
                            key={lang.code}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            onClick={() => selectLanguage(lang.code)}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-start text-xs transition-colors ${
                              selected
                                ? "bg-crimson-soft font-bold text-crimson"
                                : "font-medium hover:bg-crimson-soft/50"
                            }`}
                          >
                            <span className="truncate">
                              <span className="font-semibold">{lang.nativeName}</span>
                              {lang.nativeName !== lang.englishName && (
                                <span className="ms-1.5 opacity-75">({lang.englishName})</span>
                              )}
                              {lang.coverage === "none" && (
                                <span className="ms-1 text-[10px] opacity-65">· Unverified</span>
                              )}
                            </span>
                            {selected && <Check size={13} className="shrink-0 text-crimson" aria-hidden />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
