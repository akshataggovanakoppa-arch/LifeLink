const isProd = process.env.NODE_ENV === "production";
const rawJwtSecret = process.env.JWT_SECRET || "";
if (isProd && (!rawJwtSecret || rawJwtSecret.includes("change-in-production"))) {
  throw new Error("Production startup blocked: JWT_SECRET must be set to a strong secret.");
}

const extraOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

const vercelOrigins = [
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "",
].filter(Boolean);

export const config = {
  port: Number(process.env.PORT || 4000),
  jwtSecret: rawJwtSecret || "lifelink-local-dev-jwt-secret-key-2026",
  appOrigin: process.env.APP_ORIGIN || "http://localhost:5173",
  corsOrigins: Array.from(
    new Set([
      process.env.APP_ORIGIN || "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5173",
      "capacitor://localhost",
      "http://localhost",
      "https://localhost",
      ...vercelOrigins,
      ...extraOrigins,
    ])
  ),
  aiApiKey: process.env.AI_API_KEY || "",
  aiApiUrl: process.env.AI_API_URL || "https://api.openai.com/v1/chat/completions",
  aiModel: process.env.AI_MODEL || "gpt-4o-mini",
  resendApiKey: process.env.RESEND_API_KEY || "",
  brevoApiKey: process.env.BREVO_API_KEY || "",
  sendgridApiKey: process.env.SENDGRID_API_KEY || "",
  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: Number(process.env.SMTP_PORT || 587),
  smtpSecure: process.env.SMTP_SECURE === "true" || Number(process.env.SMTP_PORT || 587) === 465,
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  mailFrom: process.env.MAIL_FROM || "LifeLink Blood Connect <noreply@lifelink.health>",
  mailFromName: process.env.MAIL_FROM_NAME || "LifeLink Blood Connect",
  isProd,
  allowDevOtpPreview: !isProd || process.env.ALLOW_DEV_OTP_PREVIEW === "true",
  serveStatic: !process.env.VERCEL && (isProd || process.env.SERVE_STATIC === "true"),
};

export const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  hubballi: { lat: 15.3647, lng: 75.124 },
  hubli: { lat: 15.3647, lng: 75.124 },
  dharwad: { lat: 15.4589, lng: 75.0078 },
  belagavi: { lat: 15.8497, lng: 74.4977 },
  belgaum: { lat: 15.8497, lng: 74.4977 },
  bengaluru: { lat: 12.9716, lng: 77.5946 },
  bangalore: { lat: 12.9716, lng: 77.5946 },
  mysuru: { lat: 12.2958, lng: 76.6394 },
  mysore: { lat: 12.2958, lng: 76.6394 },
  mangaluru: { lat: 12.9141, lng: 74.856 },
  kalaburagi: { lat: 17.3297, lng: 76.8343 },
  shivamogga: { lat: 13.9299, lng: 75.5681 },
  pune: { lat: 18.5204, lng: 73.8567 },
  mumbai: { lat: 19.076, lng: 72.8777 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  nashik: { lat: 19.9975, lng: 73.7898 },
  hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 },
  coimbatore: { lat: 11.0168, lng: 76.9558 },
  madurai: { lat: 9.9252, lng: 78.1198 },
  kochi: { lat: 9.9312, lng: 76.2673 },
  thiruvananthapuram: { lat: 8.5241, lng: 76.9366 },
  delhi: { lat: 28.6139, lng: 77.209 },
  "new delhi": { lat: 28.6139, lng: 77.209 },
  kolkata: { lat: 22.5726, lng: 88.3639 },
  ahmedabad: { lat: 23.0225, lng: 72.5714 },
  surat: { lat: 21.1702, lng: 72.8311 },
  jaipur: { lat: 26.9124, lng: 75.7873 },
  lucknow: { lat: 26.8467, lng: 80.9462 },
  bhopal: { lat: 23.2599, lng: 77.4126 },
  indore: { lat: 22.7196, lng: 75.8577 },
  chandigarh: { lat: 30.7333, lng: 76.7794 },
  patna: { lat: 25.5941, lng: 85.1376 },
  bhubaneswar: { lat: 20.2961, lng: 85.8245 },
  guwahati: { lat: 26.1445, lng: 91.7362 },
  ranchi: { lat: 23.3441, lng: 85.3096 },
};

export function resolveCityCoords(city: string, lat?: number, lng?: number, district?: string) {
  if (typeof lat === "number" && typeof lng === "number" && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return { lat, lng };
  }
  const cityKey = city.trim().toLowerCase();
  if (CITY_COORDS[cityKey]) return CITY_COORDS[cityKey];
  if (district) {
    const distKey = district.trim().toLowerCase();
    if (CITY_COORDS[distKey]) return CITY_COORDS[distKey];
  }
  return { lat: 15.3647, lng: 75.124 };
}

export function maskPhone(phone: string): string {
  const digits = phone.replace(/\s+/g, "");
  if (digits.length <= 4) return "••••";
  return `${digits.slice(0, 5)}••••${digits.slice(-2)}`;
}

export function param(val: string | string[] | undefined): string {
  return Array.isArray(val) ? val[0] ?? "" : val ?? "";
}

const LOC_ALIASES: Record<string, string[]> = {
  hubli: ["hubli", "hubballi"],
  hubballi: ["hubballi", "hubli"],
  bangalore: ["bangalore", "bengaluru"],
  bengaluru: ["bengaluru", "bangalore"],
  "bengaluru south": ["bengaluru south", "bengaluru urban", "bengaluru", "bangalore"],
  "bengaluru north": ["bengaluru north", "bengaluru urban", "bengaluru", "bangalore"],
  "bengaluru east": ["bengaluru east", "bengaluru urban", "bengaluru", "bangalore"],
  belgaum: ["belgaum", "belagavi"],
  belagavi: ["belagavi", "belgaum"],
  mysore: ["mysore", "mysuru"],
  mysuru: ["mysuru", "mysore"],
  mangalore: ["mangalore", "mangaluru"],
  mangaluru: ["mangaluru", "mangalore"],
};

export function locMatches(haystack: string, query?: string): boolean {
  if (!query) return true;
  const target = haystack.trim().toLowerCase();
  const q = query.trim().toLowerCase();
  const variants = LOC_ALIASES[q] || [q];
  return variants.some((v) => target.includes(v));
}
