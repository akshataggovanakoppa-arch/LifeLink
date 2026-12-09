import { ReactNode } from "react";

// Soft curved healthcare backdrop behind page headings, theme-aware for both light and dark modes.
export default function PageBanner({
  title,
  subtitle,
  badge,
}: {
  title: string;
  subtitle: string;
  badge?: ReactNode;
}) {
  return (
    <section className="relative isolate overflow-hidden">
      <svg
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full w-full"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        aria-hidden
      >
        <path
          d="M0,32 C260,8 420,66 680,46 C960,24 1140,80 1440,32 L1440,224 C1180,262 980,196 740,226 C480,256 240,206 0,244 Z"
          fill="var(--banner-wave)"
        />
      </svg>
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-24 text-center sm:px-6 sm:pb-24 sm:pt-28">
        {badge}
        <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-2xl text-[15px] leading-relaxed" style={{ color: "var(--muted)" }}>
          {subtitle}
        </p>
      </div>
    </section>
  );
}
