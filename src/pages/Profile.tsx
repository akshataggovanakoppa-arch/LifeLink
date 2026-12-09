import { FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { BellRing, LogOut, Save, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import PageBanner from "../components/PageBanner";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/api";

interface Prefs {
  emergencyAlerts: boolean;
  statusUpdates: boolean;
  stockAlerts: boolean;
  donorReminders: boolean;
  campAnnouncements: boolean;
}

export default function Profile() {
  const { t } = useTranslation();
  const { user, refreshUser, logout } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [prefs, setPrefs] = useState<Prefs>({
    emergencyAlerts: true,
    statusUpdates: true,
    stockAlerts: true,
    donorReminders: true,
    campAnnouncements: true,
  });
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone);
      apiFetch<{ preferences: Prefs }>("/api/notifications")
        .then((res) => setPrefs(res.preferences))
        .catch(() => {});
    }
  }, [user]);

  if (!user) {
    return (
      <main>
        <PageBanner title={t("profile.title")} subtitle={t("common.loginRequired")} />
        <div className="mx-auto max-w-md px-6 text-center">
          <button onClick={() => navigate("/auth?next=/profile")} className="btn-pill">{t("common.goToLogin")}</button>
        </div>
      </main>
    );
  }

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/auth/profile", {
      method: "PATCH",
      body: JSON.stringify({ fullName, phone }),
    });
    await apiFetch("/api/notifications/preferences", {
      method: "PUT",
      body: JSON.stringify(prefs),
    });
    await refreshUser();
    setSavedMsg(t("success.profileSaved"));
  };

  return (
    <main>
      <PageBanner title={t("profile.title")} subtitle={`${user.fullName} (${user.role})`} />
      <div className="mx-auto -mt-8 grid max-w-4xl gap-6 px-6 md:grid-cols-2">
        <form onSubmit={saveProfile} className="card space-y-4 p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <ShieldCheck size={18} className="text-crimson" /> {t("profile.accountDetails")}
          </h2>
          {savedMsg && <p className="rounded-xl bg-emerald-50 p-2.5 text-xs font-bold text-emerald-900">{savedMsg}</p>}
          <div>
            <label className="label">{t("donate.email")}</label>
            <input disabled className="field opacity-70" value={user.email} />
          </div>
          <div>
            <label htmlFor="prof-name" className="label">{t("donate.fullName")}</label>
            <input id="prof-name" className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div>
            <label htmlFor="prof-phone" className="label">{t("donate.mobile")}</label>
            <input id="prof-phone" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <button type="submit" className="btn-pill">
              <Save size={16} /> {t("common.save")}
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
              className="inline-flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold hover:bg-crimson-soft"
              style={{ borderColor: "var(--border)" }}
            >
              <LogOut size={16} /> {t("profile.logout")}
            </button>
          </div>
        </form>

        <div className="card space-y-3 p-6">
          <h2 className="flex items-center gap-2 text-lg font-extrabold">
            <BellRing size={18} className="text-crimson" /> {t("profile.prefsTitle")}
          </h2>
          {(
            [
              ["emergencyAlerts", t("sidebar.donorCircle")],
              ["statusUpdates", t("sidebar.tracker")],
              ["stockAlerts", t("bloodBank.lowStock")],
              ["donorReminders", t("hemoHeroes.title")],
              ["campAnnouncements", t("sidebar.camps")],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex cursor-pointer items-center justify-between rounded-xl border p-3 text-sm font-semibold" style={{ borderColor: "var(--border)" }}>
              <span>{label}</span>
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#C0161F]"
                checked={prefs[key]}
                onChange={(e) => setPrefs((p) => ({ ...p, [key]: e.target.checked }))}
              />
            </label>
          ))}
        </div>
      </div>
    </main>
  );
}
