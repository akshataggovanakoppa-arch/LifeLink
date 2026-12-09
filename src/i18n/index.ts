import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import LanguageDetector from "i18next-browser-languagedetector";
import en from "./locales/en.json";
import hi from "./locales/hi.json";
import kn from "./locales/kn.json";
import ta from "./locales/ta.json";
import te from "./locales/te.json";
import ml from "./locales/ml.json";
import mr from "./locales/mr.json";
import bn from "./locales/bn.json";
import gu from "./locales/gu.json";
import pa from "./locales/pa.json";
import ur from "./locales/ur.json";
import as from "./locales/as.json";
import or from "./locales/or.json";
import ne from "./locales/ne.json";
import sa from "./locales/sa.json";
import kok from "./locales/kok.json";
import mai from "./locales/mai.json";
import doi from "./locales/doi.json";
import brx from "./locales/brx.json";
import mni from "./locales/mni.json";
import sat from "./locales/sat.json";
import ks from "./locales/ks.json";
import sd from "./locales/sd.json";
import ar from "./locales/ar.json";
import es from "./locales/es.json";

export type LanguageCountry = "India" | "International";

export type LanguageRegion =
  | "Pan-India"
  | "South India"
  | "West India"
  | "North & Central India"
  | "East & Northeast India"
  | "Middle East & Europe"
  | "Asia-Pacific & Africa";

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  englishName: string;
  country: LanguageCountry;
  region: LanguageRegion;
  speechLocales: string[];
  rtl?: boolean;
  scheduledIndian?: boolean;
  coverage: "full" | "core" | "none";
}

// Prioritized by country (India first) and organized neatly by geographic region.
export const LANGUAGE_COUNTRY_ORDER: { country: LanguageCountry; regions: LanguageRegion[] }[] = [
  {
    country: "India",
    regions: [
      "Pan-India",
      "South India",
      "West India",
      "North & Central India",
      "East & Northeast India",
    ],
  },
  {
    country: "International",
    regions: ["Middle East & Europe", "Asia-Pacific & Africa"],
  },
];

// All 22 Scheduled Indian Languages + English (India prioritized) + existing international languages
export const LANGUAGES: LanguageOption[] = [
  // India — Pan-India
  { code: "en", name: "English", nativeName: "English", englishName: "English", country: "India", region: "Pan-India", speechLocales: ["en-IN", "en-US", "en-GB", "en"], coverage: "full" },
  { code: "hi", name: "हिन्दी (Hindi)", nativeName: "हिन्दी", englishName: "Hindi", country: "India", region: "Pan-India", speechLocales: ["hi-IN", "hi"], scheduledIndian: true, coverage: "full" },
  { code: "sa", name: "संस्कृतम् (Sanskrit)", nativeName: "संस्कृतम्", englishName: "Sanskrit", country: "India", region: "Pan-India", speechLocales: ["sa-IN", "sa"], scheduledIndian: true, coverage: "full" },

  // India — South India
  { code: "kn", name: "ಕನ್ನಡ (Kannada)", nativeName: "ಕನ್ನಡ", englishName: "Kannada", country: "India", region: "South India", speechLocales: ["kn-IN", "kn"], scheduledIndian: true, coverage: "full" },
  { code: "ta", name: "தமிழ் (Tamil)", nativeName: "தமிழ்", englishName: "Tamil", country: "India", region: "South India", speechLocales: ["ta-IN", "ta-SG", "ta"], scheduledIndian: true, coverage: "full" },
  { code: "te", name: "తెలుగు (Telugu)", nativeName: "తెలుగు", englishName: "Telugu", country: "India", region: "South India", speechLocales: ["te-IN", "te"], scheduledIndian: true, coverage: "full" },
  { code: "ml", name: "മലയാളം (Malayalam)", nativeName: "മലയാളം", englishName: "Malayalam", country: "India", region: "South India", speechLocales: ["ml-IN", "ml"], scheduledIndian: true, coverage: "full" },

  // India — West India
  { code: "mr", name: "मराठी (Marathi)", nativeName: "मराठी", englishName: "Marathi", country: "India", region: "West India", speechLocales: ["mr-IN", "mr"], scheduledIndian: true, coverage: "full" },
  { code: "gu", name: "ગુજરાતી (Gujarati)", nativeName: "ગુજરાતી", englishName: "Gujarati", country: "India", region: "West India", speechLocales: ["gu-IN", "gu"], scheduledIndian: true, coverage: "full" },
  { code: "kok", name: "कोंकणी (Konkani)", nativeName: "कोंकणी", englishName: "Konkani", country: "India", region: "West India", speechLocales: ["kok-IN", "kok"], scheduledIndian: true, coverage: "core" },
  { code: "sd", name: "سنڌي (Sindhi)", nativeName: "سنڌي", englishName: "Sindhi", country: "India", region: "West India", speechLocales: ["sd-IN", "sd-PK", "sd"], rtl: true, scheduledIndian: true, coverage: "core" },

  // India — North & Central India
  { code: "pa", name: "ਪੰਜਾਬੀ (Punjabi)", nativeName: "ਪੰਜਾਬੀ", englishName: "Punjabi", country: "India", region: "North & Central India", speechLocales: ["pa-IN", "pa-Guru-IN", "pa"], scheduledIndian: true, coverage: "full" },
  { code: "ur", name: "اردو (Urdu)", nativeName: "اردو", englishName: "Urdu", country: "India", region: "North & Central India", speechLocales: ["ur-IN", "ur-PK", "ur"], rtl: true, scheduledIndian: true, coverage: "full" },
  { code: "ks", name: "کٲشُر (Kashmiri)", nativeName: "کٲشُر", englishName: "Kashmiri", country: "India", region: "North & Central India", speechLocales: ["ks-IN", "ks"], rtl: true, scheduledIndian: true, coverage: "core" },
  { code: "doi", name: "डोगरी (Dogri)", nativeName: "डोगरी", englishName: "Dogri", country: "India", region: "North & Central India", speechLocales: ["doi-IN", "doi"], scheduledIndian: true, coverage: "core" },
  { code: "mai", name: "मैथिली (Maithili)", nativeName: "मैथिली", englishName: "Maithili", country: "India", region: "North & Central India", speechLocales: ["mai-IN", "mai"], scheduledIndian: true, coverage: "core" },

  // India — East & Northeast India
  { code: "bn", name: "বাংলা (Bengali)", nativeName: "বাংলা", englishName: "Bengali", country: "India", region: "East & Northeast India", speechLocales: ["bn-IN", "bn-BD", "bn"], scheduledIndian: true, coverage: "full" },
  { code: "or", name: "ଓଡ଼ିଆ (Odia)", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", country: "India", region: "East & Northeast India", speechLocales: ["or-IN", "or"], scheduledIndian: true, coverage: "full" },
  { code: "as", name: "অসমীয়া (Assamese)", nativeName: "অসমীয়া", englishName: "Assamese", country: "India", region: "East & Northeast India", speechLocales: ["as-IN", "as"], scheduledIndian: true, coverage: "full" },
  { code: "ne", name: "नेपाली (Nepali)", nativeName: "नेपाली", englishName: "Nepali", country: "India", region: "East & Northeast India", speechLocales: ["ne-NP", "ne-IN", "ne"], scheduledIndian: true, coverage: "full" },
  { code: "mni", name: "ꯃꯩꯇꯩꯂꯣꯟ (Manipuri)", nativeName: "ꯃꯩꯇꯩꯂꯣꯟ", englishName: "Manipuri (Meitei)", country: "India", region: "East & Northeast India", speechLocales: ["mni-IN", "mni"], scheduledIndian: true, coverage: "core" },
  { code: "brx", name: "बड़ो (Bodo)", nativeName: "बड़ो", englishName: "Bodo", country: "India", region: "East & Northeast India", speechLocales: ["brx-IN", "brx"], scheduledIndian: true, coverage: "core" },
  { code: "sat", name: "ᱥᱟᱱᱛᱟᱲᱤ (Santali)", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ", englishName: "Santali", country: "India", region: "East & Northeast India", speechLocales: ["sat-IN", "sat"], scheduledIndian: true, coverage: "core" },

  // International — Middle East & Europe
  { code: "ar", name: "العربية", nativeName: "العربية", englishName: "Arabic", country: "International", region: "Middle East & Europe", speechLocales: ["ar-SA", "ar"], rtl: true, coverage: "core" },
  { code: "es", name: "Español", nativeName: "Español", englishName: "Spanish", country: "International", region: "Middle East & Europe", speechLocales: ["es-ES", "es-US", "es"], coverage: "core" },
  { code: "fr", name: "Français", nativeName: "Français", englishName: "French", country: "International", region: "Middle East & Europe", speechLocales: ["fr-FR", "fr"], coverage: "none" },
  { code: "pt", name: "Português", nativeName: "Português", englishName: "Portuguese", country: "International", region: "Middle East & Europe", speechLocales: ["pt-BR", "pt-PT", "pt"], coverage: "none" },

  // International — Asia-Pacific & Africa
  { code: "id", name: "Bahasa Indonesia", nativeName: "Bahasa Indonesia", englishName: "Indonesian", country: "International", region: "Asia-Pacific & Africa", speechLocales: ["id-ID", "id"], coverage: "none" },
  { code: "zh", name: "中文", nativeName: "中文", englishName: "Chinese", country: "International", region: "Asia-Pacific & Africa", speechLocales: ["zh-CN", "zh"], coverage: "none" },
  { code: "ja", name: "日本語", nativeName: "日本語", englishName: "Japanese", country: "International", region: "Asia-Pacific & Africa", speechLocales: ["ja-JP", "ja"], coverage: "none" },
  { code: "sw", name: "Kiswahili", nativeName: "Kiswahili", englishName: "Swahili", country: "International", region: "Asia-Pacific & Africa", speechLocales: ["sw-KE", "sw"], coverage: "none" },
];

const RTL = new Set(LANGUAGES.filter((l) => l.rtl).map((l) => l.code));

export function getLanguageMeta(code: string): LanguageOption {
  const base = code.split("-")[0];
  return LANGUAGES.find((l) => l.code === base) || LANGUAGES[0];
}

export function applyDirection(lng: string) {
  if (typeof document === "undefined") return;
  const base = lng.split("-")[0];
  document.documentElement.lang = base;
  document.documentElement.dir = RTL.has(base) ? "rtl" : "ltr";
}

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: en },
      as: { translation: as },
      bn: { translation: bn },
      brx: { translation: brx },
      doi: { translation: doi },
      gu: { translation: gu },
      hi: { translation: hi },
      kn: { translation: kn },
      ks: { translation: ks },
      kok: { translation: kok },
      mai: { translation: mai },
      ml: { translation: ml },
      mni: { translation: mni },
      mr: { translation: mr },
      ne: { translation: ne },
      or: { translation: or },
      pa: { translation: pa },
      sa: { translation: sa },
      sat: { translation: sat },
      sd: { translation: sd },
      ta: { translation: ta },
      te: { translation: te },
      ur: { translation: ur },
      ar: { translation: ar },
      es: { translation: es },
    },
    // Never silently replace missing translations with English
    fallbackLng: false,
    supportedLngs: LANGUAGES.map((l) => l.code),
    nonExplicitSupportedLngs: true,
    interpolation: { escapeValue: false },
    parseMissingKeyHandler: (key) => {
      const current = getLanguageMeta(i18n.language || i18n.resolvedLanguage || "en");
      return `[Translation unavailable in ${current.englishName}: ${key}]`;
    },
    detection: {
      order: ["localStorage", "navigator"],
      lookupLocalStorage: "lifelink.lang",
      caches: ["localStorage"],
    },
  });

applyDirection(i18n.language || i18n.resolvedLanguage || "en");
i18n.on("languageChanged", applyDirection);

export default i18n;
