import { useEffect, useRef, useState } from "react";
import { Bell, Check } from "lucide-react";
import { useTranslation } from "react-i18next";
import { apiFetch } from "../lib/api";
import { useAuth } from "../context/AuthContext";

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export default function NotificationBell() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ notifications: NotificationItem[] }>("/api/notifications")
      .then((res) => setItems(res.notifications))
      .catch(() => {});
  }, [user, open]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!user) return null;

  const unread = items.filter((i) => !i.read).length;

  const markRead = async (id: string) => {
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" }).catch(() => {});
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  return (
    <div ref={ref} className="relative" data-no-read="true">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t("nav.notifications")}
        className="relative flex h-10 w-10 items-center justify-center rounded-full border hover:bg-crimson-soft"
        style={{ borderColor: "var(--border)" }}
      >
        <Bell size={18} />
        {unread > 0 && (
          <span className="absolute -end-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-crimson px-1 text-[10px] font-bold text-white">
            {unread}
          </span>
        )}
      </button>

      {open && (
        <div className="card absolute end-0 top-12 z-50 w-80 p-3">
          <p className="px-2 pb-2 text-xs font-extrabold uppercase tracking-wider text-crimson">
            {t("nav.notifications")} ({unread} {t("nav.unread")})
          </p>
          {items.length === 0 ? (
            <p className="px-2 py-4 text-xs" style={{ color: "var(--muted)" }}>
              {t("nav.noNotifications")}
            </p>
          ) : (
            <ul className="max-h-72 space-y-2 overflow-y-auto">
              {items.map((n) => (
                <li
                  key={n.id}
                  className="rounded-xl border p-2.5 text-xs"
                  style={{
                    borderColor: "var(--border)",
                    background: n.read ? "transparent" : "var(--brand-soft)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold">{n.title}</p>
                    {!n.read && (
                      <button
                        onClick={() => markRead(n.id)}
                        className="rounded-full p-1 hover:bg-white/60"
                        title="Mark read"
                      >
                        <Check size={12} />
                      </button>
                    )}
                  </div>
                  <p className="mt-1 leading-relaxed" style={{ color: "var(--muted)" }}>
                    {n.message}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
