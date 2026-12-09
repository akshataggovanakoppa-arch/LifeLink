// @vitest-environment node
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { chunkTextForSpeech, findVoiceForLanguage } from "../src/lib/speech";
import { LANGUAGE_COUNTRY_ORDER, LANGUAGES } from "../src/i18n";

const SCHEDULED_22 = [
  "as", "bn", "brx", "doi", "gu", "hi", "kn", "ks", "kok", "mai", "ml",
  "mni", "mr", "ne", "or", "pa", "sa", "sat", "sd", "ta", "te", "ur",
];

const EXISTING_BASE = [
  "en", "hi", "kn", "ta", "te", "ml", "mr", "bn", "gu", "pa", "ur",
  "ar", "es", "fr", "pt", "id", "sw", "zh", "ja",
];

function flattenKeys(obj: Record<string, unknown>, prefix = ""): string[] {
  const keys: string[] = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v as Record<string, unknown>, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

function readLocale(code: string): Record<string, unknown> {
  const filePath = path.resolve(process.cwd(), "src", "i18n", "locales", `${code}.json`);
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

describe("22 Scheduled Indian Languages & Multilingual i18n", () => {
  it("includes all 22 Scheduled Indian Languages plus English and all existing languages", () => {
    const registered = new Set(LANGUAGES.map((l) => l.code));
    for (const code of [...SCHEDULED_22, ...EXISTING_BASE]) {
      expect(registered.has(code), `Missing language code: ${code}`).toBe(true);
    }
  });

  it("marks Urdu, Kashmiri, Sindhi, and Arabic as RTL", () => {
    for (const rtlCode of ["ur", "ks", "sd", "ar"]) {
      const meta = LANGUAGES.find((l) => l.code === rtlCode);
      expect(meta?.rtl, `${rtlCode} should be marked rtl: true`).toBe(true);
    }
  });

  it("has 100% key coverage matching en.json across full-coverage Scheduled Indian Languages", () => {
    const enKeys = flattenKeys(readLocale("en"));
    const fullIndian = ["hi", "kn", "ta", "te", "ml", "mr", "bn", "gu", "pa", "ur", "as", "or", "ne", "sa"];

    for (const code of fullIndian) {
      const keys = new Set(flattenKeys(readLocale(code)));
      const missing = enKeys.filter((k) => !keys.has(k));
      expect(missing, `Missing keys in ${code}.json: ${missing.join(", ")}`).toEqual([]);
    }
  });

  it("has core native-script coverage for Konkani, Maithili, Dogri, Bodo, Manipuri, Santali, Kashmiri, and Sindhi", () => {
    const coreSections = ["brand", "nav", "a11y", "readAloud", "common", "errors", "success", "home", "donate", "request", "sos", "footer"];
    for (const code of ["kok", "mai", "doi", "brx", "mni", "sat", "ks", "sd"]) {
      const data = readLocale(code);
      for (const sec of coreSections) {
        expect(data[sec], `Missing core section "${sec}" in ${code}.json`).toBeTruthy();
      }
    }
  });
});

describe("Multilingual Read Aloud Voice Matching & Chunking", () => {
  const mockVoices = [
    { name: "Google हिन्दी", lang: "hi-IN", voiceURI: "hi-IN" },
    { name: "Google ಕನ್ನಡ", lang: "kn-IN", voiceURI: "kn-IN" },
    { name: "Google US English", lang: "en-US", voiceURI: "en-US" },
  ] as unknown as SpeechSynthesisVoice[];

  it("selects exact device voice for Kannada and Hindi", () => {
    const kn = findVoiceForLanguage("kn", mockVoices);
    expect(kn.matchedVoice?.lang).toBe("kn-IN");

    const hi = findVoiceForLanguage("hi", mockVoices);
    expect(hi.matchedVoice?.lang).toBe("hi-IN");
  });

  it("returns null matchedVoice instead of silently falling back to English when a voice is missing", () => {
    const ta = findVoiceForLanguage("ta", mockVoices);
    expect(ta.matchedVoice).toBeNull();
    expect(ta.voices.length).toBe(3);
  });

  it("chunks long text safely for Android Chrome speechSynthesis", () => {
    const longText = "First sentence here. Second sentence is slightly longer to verify splitting across boundaries. Third sentence ends it.";
    const chunks = chunkTextForSpeech(longText, 70);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) {
      expect(c.length).toBeLessThanOrEqual(70);
    }
  });

  it("prioritizes India at the top and assigns every language to a country and region", () => {
    expect(LANGUAGE_COUNTRY_ORDER[0].country).toBe("India");
    expect(LANGUAGES[0].country).toBe("India");
    for (const lang of LANGUAGES) {
      expect(["India", "International"]).toContain(lang.country);
      expect(lang.region.length).toBeGreaterThan(0);
      expect(lang.nativeName.length).toBeGreaterThan(0);
    }
    const indianScheduled = LANGUAGES.filter((l) => l.scheduledIndian);
    expect(indianScheduled.length).toBe(22);
    expect(indianScheduled.every((l) => l.country === "India")).toBe(true);
  });
});
