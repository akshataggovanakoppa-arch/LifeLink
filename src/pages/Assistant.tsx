import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Stethoscope, Send, ShieldAlert } from "lucide-react";
import PageBanner from "../components/PageBanner";
import { apiFetch } from "../lib/api";

interface ChatMessage {
  sender: "user" | "bot";
  text: string;
  links?: { label: string; to: string }[];
}

const QUICK_PROMPTS = [
  "How does blood donation work?",
  "How do I register as a donor?",
  "How do I raise an emergency blood request?",
  "Explain blood group compatibility",
];

export default function Assistant() {
  const { t } = useTranslation();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      sender: "bot",
      text: `${t("assistant.title")} — ${t("assistant.sub")}`,
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { sender: "user", text: trimmed }]);
    setInput("");
    setBusy(true);
    try {
      const res = await apiFetch<{ reply: string; suggestedLinks?: { label: string; to: string }[] }>(
        "/api/assistant/chat",
        { method: "POST", body: JSON.stringify({ message: trimmed }) }
      );
      setMessages((prev) => [...prev, { sender: "bot", text: res.reply, links: res.suggestedLinks }]);
    } catch {
      setMessages((prev) => [...prev, { sender: "bot", text: t("errors.assistantOffline") }]);
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <main>
      <PageBanner title={t("assistant.title")} subtitle={t("assistant.sub")} />

      <div className="mx-auto -mt-8 max-w-3xl space-y-4 px-6">
        <div className="flex gap-3 rounded-[24px] border p-4 text-xs" style={{ borderColor: "var(--border-strong)", background: "var(--brand-soft)", color: "var(--ink)" }}>
          <ShieldAlert size={18} className="shrink-0 text-crimson" />
          <p>{t("assistant.notice")}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition-[background-color,border-color,transform] hover:border-crimson/50 hover:bg-crimson-soft active:scale-[0.97]"
              style={{ borderColor: "var(--border)" }}
            >
              {q}
            </button>
          ))}
        </div>

        <div className="card space-y-4 p-6">
          <div className="max-h-[380px] space-y-3 overflow-y-auto">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] whitespace-pre-line rounded-[18px] px-4 py-3 text-sm ${
                    m.sender === "user" ? "bg-crimson text-white" : "border"
                  }`}
                  style={m.sender === "bot" ? { borderColor: "var(--border)", background: "var(--input)" } : undefined}
                >
                  {m.sender === "bot" && (
                    <p className="mb-1 flex items-center gap-1.5 text-xs font-extrabold text-crimson">
                      <Stethoscope size={14} aria-hidden /> {t("assistant.title")}
                    </p>
                  )}
                  <p>{m.text}</p>
                  {m.links && m.links.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {m.links.map((l) => (
                        <Link key={l.to} to={l.to} className="inline-flex min-h-[32px] items-center rounded-full bg-crimson px-3 py-1 text-xs font-bold text-white">
                          {l.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={onSubmit} className="flex gap-2">
            <input
              className="field"
              placeholder={t("assistant.placeholder")}
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={busy} aria-label={t("common.submit")} className="btn-pill !px-5">
              <Send size={16} aria-hidden />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
