import { FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { ClipboardCheck, ShieldAlert } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";

export default function Eligibility() {
  const { t } = useTranslation();
  const [age, setAge] = useState(25);
  const [weightOk, setWeightOk] = useState(true);
  const [recentIllness, setRecentIllness] = useState(false);
  const [lastDonationDate, setLastDonationDate] = useState("");
  const [result, setResult] = useState<{
    preliminaryClear: boolean;
    flags: string[];
    summaryNote: string;
    disclaimer: string;
  } | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await apiFetch<NonNullable<typeof result>>("/api/donors/eligibility", {
      method: "POST",
      body: JSON.stringify({ age, weightOk, recentIllness, lastDonationDate: lastDonationDate || null }),
    });
    setResult(res);
  };

  return (
    <main>
      <PageBanner title={t("eligibility.title")} subtitle={t("eligibility.sub")} />

      <div className="mx-auto -mt-8 max-w-2xl space-y-5 px-6">
        <div className="flex gap-3 rounded-[24px] border p-4 text-xs" style={{ borderColor: "var(--border-strong)", background: "var(--brand-soft)", color: "var(--ink)" }}>
          <ShieldAlert size={18} className="shrink-0 text-crimson" />
          <p>{t("eligibility.notice")}</p>
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6">
          <div>
            <label htmlFor="el-age" className="label">{t("eligibility.ageLabel")}</label>
            <input id="el-age" type="number" min={10} max={90} className="field" value={age} onChange={(e) => setAge(Number(e.target.value))} />
          </div>

          <div>
            <label htmlFor="el-last" className="label">{t("eligibility.lastLabel")}</label>
            <input id="el-last" type="date" className="field" value={lastDonationDate} onChange={(e) => setLastDonationDate(e.target.value)} />
          </div>

          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-[#C0161F]" checked={weightOk} onChange={(e) => setWeightOk(e.target.checked)} />
            {t("eligibility.weightOk")}
          </label>

          <label className="flex cursor-pointer items-center gap-3 text-sm font-semibold">
            <input type="checkbox" className="h-4 w-4 accent-[#C0161F]" checked={recentIllness} onChange={(e) => setRecentIllness(e.target.checked)} />
            {t("eligibility.recentIllness")}
          </label>

          <button type="submit" className="btn-pill">
            <ClipboardCheck size={16} /> {t("eligibility.checkBtn")}
          </button>
        </form>

        {result && (
          <div className="card p-6">
            <h2 className="text-lg font-extrabold text-crimson">{t("eligibility.summaryTitle")}</h2>
            <p className="mt-2 text-sm leading-relaxed">{result.summaryNote}</p>
            <p className="mt-3 text-xs" style={{ color: "var(--muted)" }}>{result.disclaimer}</p>
          </div>
        )}
      </div>
    </main>
  );
}
