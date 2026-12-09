import { FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CalendarHeart, MapPin, PlusCircle, Users } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface CampItem {
  id: string;
  title: string;
  organizerName: string;
  organizerType: string;
  venue: string;
  city: string;
  district: string;
  startAt: string;
  description: string | null;
  verified: boolean;
  isDemo: boolean;
  _count: { registrations: number };
}

export default function Camps() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [camps, setCamps] = useState<CampItem[]>([]);
  const [cityFilter, setCityFilter] = useState("");
  const [regName, setRegName] = useState(user?.fullName || "");
  const [regPhone, setRegPhone] = useState(user?.phone || "");
  const [regRole, setRegRole] = useState<"DONOR" | "VOLUNTEER">("DONOR");

  const [title, setTitle] = useState("");
  const [organizerName, setOrganizerName] = useState("");
  const [organizerType, setOrganizerType] = useState<"COLLEGE" | "NGO" | "HOSPITAL" | "COMMUNITY">("COLLEGE");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [startAt, setStartAt] = useState(() => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16));
  const [endAt, setEndAt] = useState(() => new Date(Date.now() + 7 * 86400000 + 6 * 3600000).toISOString().slice(0, 16));
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    const q = cityFilter ? `?city=${encodeURIComponent(cityFilter)}` : "";
    const res = await apiFetch<{ camps: CampItem[] }>(`/api/camps${q}`);
    setCamps(res.camps);
  };

  useEffect(() => {
    load();
  }, []);

  const joinCamp = async (campId: string) => {
    if (!regName || !regPhone) {
      setMsg(t("errors.campFields"));
      return;
    }
    await apiFetch(`/api/camps/${campId}/register`, {
      method: "POST",
      body: JSON.stringify({ name: regName, phone: regPhone, role: regRole }),
    });
    setMsg(t("success.campJoined"));
    load();
  };

  const createCamp = async (e: FormEvent) => {
    e.preventDefault();
    await apiFetch("/api/camps", {
      method: "POST",
      body: JSON.stringify({ title, organizerName, organizerType, venue, city, district, startAt, endAt }),
    });
    setTitle("");
    setOrganizerName("");
    setVenue("");
    setMsg(t("success.campPublished"));
    load();
  };

  return (
    <main>
      <PageBanner title={t("camps.title")} subtitle={t("camps.sub")} />

      <div className="mx-auto -mt-8 max-w-6xl space-y-6 px-6">
        {msg && <div className="card p-4 text-xs font-bold text-emerald-800">{msg}</div>}

        <div className="card grid gap-3 p-5 sm:grid-cols-4">
          <input className="field" placeholder={t("donate.fullName")} value={regName} onChange={(e) => setRegName(e.target.value)} />
          <input className="field" placeholder={t("donate.mobile")} value={regPhone} onChange={(e) => setRegPhone(e.target.value)} />
          <select className="field" value={regRole} onChange={(e) => setRegRole(e.target.value as "DONOR" | "VOLUNTEER")}>
            <option value="DONOR">{t("camps.joinDonor")}</option>
            <option value="VOLUNTEER">{t("camps.joinVolunteer")}</option>
          </select>
          <div className="flex gap-2">
            <input className="field" placeholder={t("availability.filterCity")} value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} />
            <button onClick={load} className="btn-pill !px-4 !py-2 !text-xs">{t("common.search")}</button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {camps.map((c) => (
            <div key={c.id} className="card flex flex-col justify-between p-6">
              <div>
                <div className="flex items-center justify-between text-xs font-bold text-crimson">
                  <span className="inline-flex items-center gap-1"><CalendarHeart size={14} /> {c.organizerType}</span>
                  <span>{c.verified ? t("common.verified") : t("common.pendingVerification")}</span>
                </div>
                <h2 className="mt-2 text-lg font-extrabold">{c.title}</h2>
                <p className="mt-1 text-xs font-semibold">{c.organizerName}</p>
                <p className="mt-2 flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
                  <MapPin size={13} /> {c.venue}, {c.city}, {c.district}
                </p>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  {new Date(c.startAt).toLocaleString()}
                </p>
                {c.description && <p className="mt-2 text-xs leading-relaxed">{c.description}</p>}
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 text-xs font-bold" style={{ color: "var(--muted)" }}>
                  <Users size={14} /> {c._count.registrations}
                </span>
                <button onClick={() => joinCamp(c.id)} className="btn-pill !px-4 !py-2 !text-xs">
                  {regRole === "VOLUNTEER" ? t("camps.joinVolunteer") : t("camps.joinDonor")}
                </button>
              </div>
            </div>
          ))}
        </div>

        {user && (
          <form onSubmit={createCamp} className="card space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <PlusCircle size={18} className="text-crimson" /> {t("camps.publishTitle")}
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="field" required placeholder={t("camps.title")} value={title} onChange={(e) => setTitle(e.target.value)} />
              <input className="field" required placeholder="Organizer" value={organizerName} onChange={(e) => setOrganizerName(e.target.value)} />
              <select className="field" value={organizerType} onChange={(e) => setOrganizerType(e.target.value as typeof organizerType)}>
                <option value="COLLEGE">College</option>
                <option value="NGO">NGO</option>
                <option value="HOSPITAL">Hospital</option>
                <option value="COMMUNITY">Community</option>
              </select>
              <input className="field" required placeholder="Venue" value={venue} onChange={(e) => setVenue(e.target.value)} />
              <input className="field" required placeholder={t("common.city")} value={city} onChange={(e) => setCity(e.target.value)} />
              <input className="field" required placeholder={t("common.district")} value={district} onChange={(e) => setDistrict(e.target.value)} />
              <input type="datetime-local" className="field" value={startAt} onChange={(e) => setStartAt(e.target.value)} />
              <input type="datetime-local" className="field" value={endAt} onChange={(e) => setEndAt(e.target.value)} />
            </div>
            <button type="submit" className="btn-pill">{t("camps.publishBtn")}</button>
          </form>
        )}
      </div>
    </main>
  );
}
