import { BLOOD_GROUPS, BloodGroup } from "../lib/blood";

export default function BloodGroupPicker({
  value,
  onChange,
  label,
}: {
  value: BloodGroup | "";
  onChange: (g: BloodGroup) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-4 gap-2.5">
      {BLOOD_GROUPS.map((g) => {
        const on = value === g;
        return (
          <button
            key={g}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(g)}
            className={`tabular-nums min-h-[46px] rounded-[14px] border text-[15px] font-extrabold active:scale-[0.97] ${
              on
                ? "border-crimson bg-crimson text-white shadow-pill"
                : "hover:border-crimson/70 hover:bg-crimson-soft/40"
            }`}
            style={{
              ...(on ? {} : { background: "var(--input)", borderColor: "var(--border-strong)", color: "var(--ink)" }),
              transitionProperty: "transform, background-color, border-color, box-shadow",
              transitionDuration: "160ms",
              transitionTimingFunction: "cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {g}
          </button>
        );
      })}
    </div>
  );
}
