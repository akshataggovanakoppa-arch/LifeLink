import { useEffect, useRef, useState } from "react";
import { Accessibility, Moon, Minus, Plus, Volume2, Contrast, Eye, Play, Pause, Square, AlertCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  chunkTextForSpeech,
  extractReadableText,
  findVoiceForLanguage,
  getAvailableVoices,
  isSpeechSupported,
} from "../lib/speech";

interface Prefs {
  simple: boolean;
  dark: boolean;
  contrast: boolean;
  size: number;
}

type SpeechState = "idle" | "playing" | "paused";

const KEY = "lifelink.a11y";
const DEFAULTS: Prefs = { simple: false, dark: false, contrast: false, size: 100 };

function load(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULTS;
  }
}

function apply(p: Prefs) {
  const r = document.documentElement;
  r.dataset.theme = p.dark ? "dark" : "light";
  r.dataset.contrast = p.contrast ? "high" : "normal";
  r.dataset.simple = String(p.simple);
  r.style.fontSize = `${(p.simple ? 118 : 100) * (p.size / 100) * 0.16}px`;
}

export default function AccessibilityMenu() {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const [prefs, setPrefs] = useState<Prefs>(load);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getAvailableVoices());
  const [speechState, setSpeechState] = useState<SpeechState>("idle");
  const [altVoiceUri, setAltVoiceUri] = useState<string>("");
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);

  const ref = useRef<HTMLDivElement>(null);
  const chunksRef = useRef<string[]>([]);
  const indexRef = useRef<number>(0);
  const activeVoiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const cancelledRef = useRef<boolean>(false);

  const currentLang = (i18n.language || i18n.resolvedLanguage || "en").split("-")[0];
  const voiceMatch = findVoiceForLanguage(currentLang, voices);

  useEffect(() => {
    apply(prefs);
    try {
      localStorage.setItem(KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
  }, [prefs]);

  useEffect(() => {
    if (!isSpeechSupported()) return;
    const updateVoices = () => setVoices(getAvailableVoices());
    updateVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", updateVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", updateVoices);
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    if (!altVoiceUri && voiceMatch.voices.length > 0) {
      setAltVoiceUri(voiceMatch.voices[0].voiceURI);
    }
  }, [voiceMatch.voices, altVoiceUri]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const set = (patch: Partial<Prefs>) => setPrefs((p) => ({ ...p, ...patch }));

  const speakNextChunk = () => {
    if (cancelledRef.current) return;
    const chunks = chunksRef.current;
    const idx = indexRef.current;
    if (idx >= chunks.length) {
      setSpeechState("idle");
      setSpeechStatus(null);
      return;
    }

    const u = new SpeechSynthesisUtterance(chunks[idx]);
    const voice = activeVoiceRef.current;
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    } else {
      u.lang = voiceMatch.targetLocales[0] || currentLang;
    }
    u.onend = () => {
      if (cancelledRef.current) return;
      indexRef.current += 1;
      speakNextChunk();
    };
    u.onerror = () => {
      setSpeechState("idle");
    };
    window.speechSynthesis.speak(u);
  };

  const startSpeaking = (useAlternative = false) => {
    setSpeechStatus(null);
    if (!isSpeechSupported()) {
      setSpeechStatus(t("readAloud.unsupported"));
      return;
    }

    let chosenVoice: SpeechSynthesisVoice | null = voiceMatch.matchedVoice;
    if (!chosenVoice) {
      if (!useAlternative) {
        setSpeechStatus(t("readAloud.voiceMissing", { lang: voiceMatch.languageName }));
        return;
      }
      chosenVoice = voiceMatch.voices.find((v) => v.voiceURI === altVoiceUri) || null;
      if (!chosenVoice) {
        setSpeechStatus(t("readAloud.noVoices"));
        return;
      }
    }

    const text = extractReadableText();
    if (!text) {
      setSpeechStatus(t("readAloud.nothingToRead"));
      return;
    }

    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    cancelledRef.current = false;

    chunksRef.current = chunkTextForSpeech(text);
    indexRef.current = 0;
    activeVoiceRef.current = chosenVoice;
    setSpeechState("playing");
    setSpeechStatus(`${t("readAloud.reading")} ${chosenVoice.name} (${chosenVoice.lang})`);
    speakNextChunk();
  };

  const pauseSpeaking = () => {
    if (!isSpeechSupported()) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setSpeechState("paused");
    }
  };

  const resumeSpeaking = () => {
    if (!isSpeechSupported()) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setSpeechState("playing");
    } else if (speechState === "paused") {
      setSpeechState("playing");
      speakNextChunk();
    }
  };

  const stopSpeaking = () => {
    if (!isSpeechSupported()) return;
    cancelledRef.current = true;
    window.speechSynthesis.cancel();
    chunksRef.current = [];
    indexRef.current = 0;
    setSpeechState("idle");
    setSpeechStatus(null);
  };

  const Row = ({
    icon, label, on, onClick,
  }: { icon: React.ReactNode; label: string; on: boolean; onClick: () => void }) => (
    <button
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm font-semibold hover:bg-crimson-soft"
    >
      <span className="flex items-center gap-2">{icon}{label}</span>
      <span className={`h-5 w-9 rounded-full p-0.5 transition ${on ? "bg-crimson" : "bg-gray-300"}`}>
        <span className={`block h-4 w-4 rounded-full bg-white transition ${on ? "translate-x-4 rtl:-translate-x-4" : ""}`} />
      </span>
    </button>
  );

  return (
    <div ref={ref} className="relative" data-no-read="true">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("nav.accessibility")}
        className="flex h-10 w-10 items-center justify-center rounded-full border hover:bg-crimson-soft"
        style={{ borderColor: "var(--border)" }}
      >
        <Accessibility size={18} />
      </button>

      {open && (
        <div className="card absolute end-0 top-12 z-50 w-80 space-y-2 p-3">
          <Row icon={<Eye size={16} />} label={t("a11y.simple")} on={prefs.simple} onClick={() => set({ simple: !prefs.simple })} />
          <Row icon={<Moon size={16} />} label={t("a11y.dark")} on={prefs.dark} onClick={() => set({ dark: !prefs.dark })} />
          <Row icon={<Contrast size={16} />} label={t("a11y.contrast")} on={prefs.contrast} onClick={() => set({ contrast: !prefs.contrast })} />
          <div className="flex items-center justify-between px-3 py-2 text-sm font-semibold">
            <span>{t("a11y.textSize")}</span>
            <span className="flex items-center gap-2">
              <button aria-label={t("a11y.smaller")} onClick={() => set({ size: Math.max(85, prefs.size - 10) })} className="rounded-full border p-1.5"><Minus size={14} /></button>
              <span className="w-10 text-center">{prefs.size}%</span>
              <button aria-label={t("a11y.larger")} onClick={() => set({ size: Math.min(150, prefs.size + 10) })} className="rounded-full border p-1.5"><Plus size={14} /></button>
            </span>
          </div>

          <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--border)" }}>
            <p className="flex items-center gap-1.5 px-1 text-xs font-extrabold text-crimson">
              <Volume2 size={14} /> {t("readAloud.title")}
            </p>

            {!voiceMatch.supported ? (
              <p className="rounded-xl bg-red-50 p-2 text-xs text-red-800">{t("readAloud.unsupported")}</p>
            ) : voiceMatch.matchedVoice ? (
              <p className="px-1 text-[11px]" style={{ color: "var(--muted)" }}>
                {t("readAloud.voiceFound")} <strong>{voiceMatch.matchedVoice.name}</strong> ({voiceMatch.matchedVoice.lang})
              </p>
            ) : (
              <div className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                <p className="flex items-start gap-1.5 font-bold">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{t("readAloud.voiceMissing", { lang: voiceMatch.languageName })}</span>
                </p>
                {voiceMatch.voices.length > 0 ? (
                  <>
                    <p>{t("readAloud.chooseAlternative", { lang: voiceMatch.languageName })}</p>
                    <select
                      className="w-full rounded-lg border bg-white px-2 py-1 text-[11px] text-gray-900"
                      value={altVoiceUri}
                      onChange={(e) => setAltVoiceUri(e.target.value)}
                    >
                      {voiceMatch.voices.map((v) => (
                        <option key={v.voiceURI} value={v.voiceURI}>
                          {v.name} ({v.lang})
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => startSpeaking(true)}
                      className="w-full rounded-lg bg-amber-700 px-2.5 py-1.5 text-[11px] font-bold text-white"
                    >
                      {t("readAloud.useAlternative")}
                    </button>
                  </>
                ) : (
                  <p>{t("readAloud.noVoices")}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-4 gap-1.5">
              <button
                type="button"
                onClick={() => startSpeaking(false)}
                className="flex items-center justify-center gap-1 rounded-xl bg-crimson px-2 py-2 text-[11px] font-bold text-white"
              >
                <Play size={12} /> {t("readAloud.play")}
              </button>
              <button
                type="button"
                onClick={pauseSpeaking}
                disabled={speechState !== "playing"}
                className="flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold disabled:opacity-40"
                style={{ borderColor: "var(--border)" }}
              >
                <Pause size={12} /> {t("readAloud.pause")}
              </button>
              <button
                type="button"
                onClick={resumeSpeaking}
                disabled={speechState !== "paused"}
                className="flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold disabled:opacity-40"
                style={{ borderColor: "var(--border)" }}
              >
                <Play size={12} /> {t("readAloud.resume")}
              </button>
              <button
                type="button"
                onClick={stopSpeaking}
                disabled={speechState === "idle"}
                className="flex items-center justify-center gap-1 rounded-xl border px-2 py-2 text-[11px] font-bold disabled:opacity-40"
                style={{ borderColor: "var(--border)" }}
              >
                <Square size={12} /> {t("readAloud.stop")}
              </button>
            </div>

            {speechStatus && (
              <p className="px-1 text-[11px] font-semibold text-crimson">{speechStatus}</p>
            )}
          </div>
        </div>
      )}

      {speechState !== "idle" && !open && (
        <div className="card fixed bottom-20 end-5 z-50 flex items-center gap-2 px-3 py-2 text-xs shadow-lg">
          <Volume2 size={14} className="text-crimson" />
          <span className="font-bold">{speechState === "paused" ? t("readAloud.paused") : t("readAloud.reading")}</span>
          {speechState === "playing" ? (
            <button onClick={pauseSpeaking} className="rounded-full border px-2 py-0.5 font-bold">{t("readAloud.pause")}</button>
          ) : (
            <button onClick={resumeSpeaking} className="rounded-full border px-2 py-0.5 font-bold">{t("readAloud.resume")}</button>
          )}
          <button onClick={stopSpeaking} className="rounded-full bg-crimson px-2 py-0.5 font-bold text-white">{t("readAloud.stop")}</button>
        </div>
      )}
    </div>
  );
}
