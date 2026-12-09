import { FormEvent, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Building2, Eye, EyeOff, HeartHandshake, KeyRound, Lock, MailCheck, ShieldCheck, Siren, UserPlus } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { AuthUser, useAuth } from "../context/AuthContext";
import { BLOOD_GROUPS, USER_ROLES, UserRole } from "../../shared/blood";

type Mode = "login" | "register" | "verify" | "forgot";

export default function Auth() {
  const { t } = useTranslation();
  const { setSession, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawNext = searchParams.get("next");
  const nextPath = rawNext && rawNext.startsWith("/") ? rawNext : "/dashboard";
  const initialMode = searchParams.get("mode") === "register" ? "register" : "login";

  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<UserRole>("DONOR");
  const [dob, setDob] = useState("1998-01-01");
  const [bloodGroup, setBloodGroup] = useState<(typeof BLOOD_GROUPS)[number]>("O+");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [licenseNo, setLicenseNo] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setSession(res.token, res.user);
      navigate(nextPath);
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser; devOtpPreview?: string; message: string }>(
        "/api/auth/register",
        {
          method: "POST",
          body: JSON.stringify({
            email,
            password,
            fullName,
            phone,
            role,
            dob: role === "DONOR" ? dob : undefined,
            bloodGroup: role === "DONOR" ? bloodGroup : undefined,
            city: city || "Hubballi",
            district: district || "Dharwad",
            state: stateName || "Karnataka",
            organizationName: role === "BLOOD_BANK" ? organizationName : undefined,
            licenseNo: role === "BLOOD_BANK" ? licenseNo : undefined,
          }),
        }
      );
      setSession(res.token, res.user);
      setOtpPreview(res.devOtpPreview || null);
      setMessage(res.message);
      setMode("verify");
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await apiFetch("/api/auth/verify-otp", {
        method: "POST",
        body: JSON.stringify({ email, code: otpCode }),
      });
      await refreshUser();
      navigate(nextPath);
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (!otpPreview) {
        const res = await apiFetch<{ devOtpPreview?: string; message: string }>("/api/auth/forgot-password", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        setOtpPreview(res.devOtpPreview || "sent");
        setMessage(res.message);
      } else {
        const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
          method: "POST",
          body: JSON.stringify({ email, code: otpCode, newPassword }),
        });
        setMessage(res.message);
        setOtpPreview(null);
        setMode("login");
      }
    } catch (err) {
      setError((err as Error).message || t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const roleCards = [
    {
      icon: HeartHandshake,
      title: "Voluntary Donors",
      desc: "Manage availability, download your verified Digital Donor ID, and view completed donation certificates.",
    },
    {
      icon: Siren,
      title: "Patients & Seekers",
      desc: "Save emergency requests, coordinate with compatible blood groups, and track rescue status updates.",
    },
    {
      icon: Building2,
      title: "Blood Banks & Hospitals",
      desc: "Maintain component inventory, verify completed donations, and respond directly to urgent requests.",
    },
  ];

  return (
    <main>
      <PageBanner title={t("auth.title")} subtitle={t("auth.sub")} />

      <div className="mx-auto -mt-8 grid max-w-5xl gap-6 px-5 sm:px-6 lg:grid-cols-[1.35fr_0.85fr]">
        <div className="card p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap gap-2">
            {(
              [
                { id: "login", label: t("auth.login") },
                { id: "register", label: t("auth.register") },
                { id: "verify", label: t("auth.verifyOtp") },
                { id: "forgot", label: t("auth.forgot") },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setMode(tab.id);
                  setError(null);
                }}
                className={`min-h-[40px] rounded-full px-4 py-2 text-xs font-bold transition-[background-color,border-color,color,transform] active:scale-[0.97] ${
                  mode === tab.id ? "bg-crimson text-white shadow-pill" : "border hover:bg-crimson-soft"
                }`}
                style={mode === tab.id ? undefined : { borderColor: "var(--border)" }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mb-4 rounded-[16px] border border-red-300 bg-red-50 p-3 text-sm font-semibold text-red-800">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 rounded-[16px] border border-emerald-300 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900">
              {message}
              {otpPreview && otpPreview !== "sent" && (
                <span className="mt-1 block font-mono text-xs tabular-nums">Verification OTP: {otpPreview}</span>
              )}
            </div>
          )}

          {mode === "login" && (
            <form onSubmit={handleLogin} className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <Lock size={20} className="text-crimson" aria-hidden /> {t("auth.signInTitle")}
              </h2>
              <div>
                <label htmlFor="login-email" className="label">{t("donate.email")}</label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="name@example.com"
                  className="field"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="login-pass" className="label">Password</label>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    className="field !pe-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-2 opacity-65 hover:bg-crimson-soft hover:opacity-100"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMode("forgot");
                    setError(null);
                  }}
                  className="font-bold text-crimson hover:underline"
                >
                  {t("auth.forgot")}?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("register");
                    setError(null);
                  }}
                  className="font-bold hover:text-crimson"
                  style={{ color: "var(--muted)" }}
                >
                  New to LifeLink? {t("auth.register")}
                </button>
              </div>

              <button type="submit" disabled={busy} className="btn-pill w-full">
                {busy ? t("common.loading") : t("auth.login")}
              </button>
            </form>
          )}

          {mode === "register" && (
            <form onSubmit={handleRegister} className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <UserPlus size={20} className="text-crimson" aria-hidden /> {t("auth.createTitle")}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-role" className="label">Account Type</label>
                  <select id="reg-role" className="field" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                    {USER_ROLES.map((r) => (
                      <option key={r} value={r}>{r.replace("_", " ")}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="reg-name" className="label">{t("donate.fullName")}</label>
                  <input id="reg-name" required className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="reg-email" className="label">{t("donate.email")}</label>
                  <input id="reg-email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="reg-phone" className="label">{t("donate.mobile")}</label>
                  <input id="reg-phone" type="tel" required placeholder="+91 98765 43210" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>

              <div>
                <label htmlFor="reg-pass" className="label">Password (minimum 8 characters)</label>
                <div className="relative">
                  <input
                    id="reg-pass"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="field !pe-11"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded-full p-2 opacity-65 hover:bg-crimson-soft hover:opacity-100"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {role === "DONOR" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-dob" className="label">{t("donate.dob")}</label>
                    <input id="reg-dob" type="date" required className="field" value={dob} onChange={(e) => setDob(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="reg-bg" className="label">{t("common.bloodGroup")}</label>
                    <select id="reg-bg" className="field" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value as (typeof BLOOD_GROUPS)[number])}>
                      {BLOOD_GROUPS.map((bg) => (
                        <option key={bg} value={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {role === "BLOOD_BANK" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reg-org" className="label">{t("request.hospital")}</label>
                    <input id="reg-org" required className="field" value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="reg-lic" className="label">{t("availability.license")}</label>
                    <input id="reg-lic" className="field" value={licenseNo} onChange={(e) => setLicenseNo(e.target.value)} />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="reg-state" className="label">{t("common.state")}</label>
                  <input id="reg-state" placeholder="Karnataka" className="field" value={stateName} onChange={(e) => setStateName(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="reg-dist" className="label">{t("common.district")}</label>
                  <input id="reg-dist" placeholder="Bengaluru Urban" className="field" value={district} onChange={(e) => setDistrict(e.target.value)} />
                </div>
                <div>
                  <label htmlFor="reg-city" className="label">{t("common.city")}</label>
                  <input id="reg-city" placeholder="Bengaluru" className="field" value={city} onChange={(e) => setCity(e.target.value)} />
                </div>
              </div>

              <button type="submit" disabled={busy} className="btn-pill w-full">
                {busy ? t("common.loading") : t("auth.register")}
              </button>
            </form>
          )}

          {mode === "verify" && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <MailCheck size={20} className="text-crimson" aria-hidden /> {t("auth.verifyOtp")}
              </h2>
              <div>
                <label htmlFor="ver-email" className="label">{t("donate.email")}</label>
                <input id="ver-email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div>
                <label htmlFor="ver-otp" className="label">6-Digit OTP</label>
                <input id="ver-otp" maxLength={6} required className="field font-mono tabular-nums" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} />
              </div>
              <button type="submit" disabled={busy} className="btn-pill w-full">{t("auth.verifyOtp")}</button>
            </form>
          )}

          {mode === "forgot" && (
            <form onSubmit={handleForgot} className="space-y-4">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <KeyRound size={20} className="text-crimson" aria-hidden /> {t("auth.forgot")}
              </h2>
              <div>
                <label htmlFor="fp-email" className="label">{t("donate.email")}</label>
                <input id="fp-email" type="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              {otpPreview && (
                <>
                  <div>
                    <label htmlFor="fp-otp" className="label">OTP</label>
                    <input id="fp-otp" maxLength={6} required className="field font-mono tabular-nums" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="fp-pass" className="label">New Password</label>
                    <input id="fp-pass" type="password" minLength={8} required className="field" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
                  </div>
                </>
              )}
              <button type="submit" disabled={busy} className="btn-pill w-full">
                {t("common.submit")}
              </button>
            </form>
          )}
        </div>

        <aside className="space-y-4">
          <div className="card p-6">
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <ShieldCheck size={18} className="text-crimson" aria-hidden /> Account Portals &amp; Security
            </h3>
            <div className="mt-4 space-y-4">
              {roleCards.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3">
                  <Icon size={18} className="mt-0.5 shrink-0 text-crimson" aria-hidden />
                  <div>
                    <p className="text-xs font-extrabold">{title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed" style={{ color: "var(--muted)" }}>{desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="card-inset mt-5 space-y-2.5 p-4 text-xs">
              <p className="font-bold">Need urgent blood assistance?</p>
              <p style={{ color: "var(--muted)" }}>
                Emergency requests and donor search remain open even before signing in.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <Link to="/request" className="btn-pill !min-h-[36px] !px-4 !py-1.5 !text-xs">
                  {t("nav.request")}
                </Link>
                <Link to="/donors" className="btn-secondary !min-h-[36px] !px-4 !py-1.5 !text-xs">
                  {t("nav.donors")}
                </Link>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
