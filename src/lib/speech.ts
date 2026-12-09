import { getLanguageMeta } from "../i18n";

export interface VoiceMatchResult {
  supported: boolean;
  voices: SpeechSynthesisVoice[];
  matchedVoice: SpeechSynthesisVoice | null;
  targetLocales: string[];
  languageName: string;
}

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSupported()) return [];
  return window.speechSynthesis.getVoices() || [];
}

export function findVoiceForLanguage(langCode: string, voices: SpeechSynthesisVoice[]): VoiceMatchResult {
  const meta = getLanguageMeta(langCode);
  const supported = isSpeechSupported();

  if (voices.length === 0) {
    return {
      supported,
      voices,
      matchedVoice: null,
      targetLocales: meta.speechLocales,
      languageName: meta.englishName,
    };
  }

  const normalizedTargets = meta.speechLocales.map((l) => l.toLowerCase());
  const base = langCode.split("-")[0].toLowerCase();

  // 1. Exact locale match (e.g. kn-IN)
  let matched =
    voices.find((v) => normalizedTargets.includes(v.lang.toLowerCase())) ||
    // 2. Prefix / base language match (e.g. kn, hi, ta)
    voices.find((v) => v.lang.toLowerCase().split("-")[0] === base) ||
    null;

  // Sort alternative voices with Indian locales first for easier selection
  const sortedVoices = [...voices].sort((a, b) => {
    const aIn = a.lang.toLowerCase().endsWith("-in") ? 0 : 1;
    const bIn = b.lang.toLowerCase().endsWith("-in") ? 0 : 1;
    return aIn - bIn || a.lang.localeCompare(b.lang);
  });

  return {
    supported,
    voices: sortedVoices,
    matchedVoice: matched,
    targetLocales: meta.speechLocales,
    languageName: meta.englishName,
  };
}

const SKIP_TAGS = new Set(["BUTTON", "SELECT", "OPTION", "SVG", "SCRIPT", "STYLE", "NOSCRIPT", "NAV", "FOOTER", "HEADER"]);

export function extractReadableText(): string {
  const root = document.querySelector("main") || document.body;
  if (!root) return "";

  const parts: string[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  let node: Node | null = walker.nextNode();

  while (node) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const role = el.getAttribute("role");
      if (
        SKIP_TAGS.has(el.tagName) ||
        el.getAttribute("aria-hidden") === "true" ||
        el.dataset.noRead === "true" ||
        role === "button" ||
        role === "radio" ||
        el.classList.contains("btn-pill") ||
        el.classList.contains("sr-only")
      ) {
        // Skip entire subtree
        let sibling = el.nextSibling;
        while (!sibling && el.parentElement && el.parentElement !== root) {
          const parent = el.parentElement;
          sibling = parent.nextSibling;
          if (sibling) {
            walker.currentNode = sibling;
            break;
          }
          break;
        }
        if (el.nextSibling) {
          walker.currentNode = el.nextSibling;
          node = walker.currentNode;
          continue;
        }
      }
    } else if (node.nodeType === Node.TEXT_NODE) {
      const parent = node.parentElement;
      if (
        parent &&
        !parent.closest("button, select, svg, nav, footer, header, [role='button'], [aria-hidden='true'], [data-no-read='true'], .btn-pill, .sr-only")
      ) {
        const text = (node.textContent || "").replace(/\s+/g, " ").trim();
        if (text && text.length > 1) {
          parts.push(text);
        }
      }
    }
    node = walker.nextNode();
  }

  // Deduplicate consecutive identical strings
  const deduped: string[] = [];
  for (const p of parts) {
    if (deduped[deduped.length - 1] !== p) {
      deduped.push(p);
    }
  }
  return deduped.join(". ").replace(/\.\s*\./g, ".");
}

// Chunk text into sentence-sized pieces (~180 chars) for reliable playback & Pause/Resume on Android Chrome
export function chunkTextForSpeech(text: string, maxLen = 180): string[] {
  const sentences = text
    .split(/(?<=[.!?।॥])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if (s.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      for (let i = 0; i < s.length; i += maxLen) {
        chunks.push(s.slice(i, i + maxLen));
      }
    } else if ((current + " " + s).trim().length > maxLen) {
      if (current) chunks.push(current);
      current = s;
    } else {
      current = (current + " " + s).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}
