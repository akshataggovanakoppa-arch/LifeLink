import { afterEach, describe, expect, it, vi } from "vitest";
import { config } from "../server/config";
import { sendOtpEmail, validateEmailWithDisify } from "../server/services/mail";

describe("Transactional Email OTP Service", () => {
  const originalResend = config.resendApiKey;
  const originalBrevo = config.brevoApiKey;
  const originalSendgrid = config.sendgridApiKey;
  const originalSmtpHost = config.smtpHost;
  const originalSmtpUser = config.smtpUser;
  const originalSmtpPass = config.smtpPass;
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    config.resendApiKey = originalResend;
    config.brevoApiKey = originalBrevo;
    config.sendgridApiKey = originalSendgrid;
    config.smtpHost = originalSmtpHost;
    config.smtpUser = originalSmtpUser;
    config.smtpPass = originalSmtpPass;
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it("falls back cleanly to dev-preview when neither Resend nor SMTP is configured", async () => {
    config.resendApiKey = "";
    config.brevoApiKey = "";
    config.sendgridApiKey = "";
    config.smtpHost = "";
    config.smtpUser = "";
    config.smtpPass = "";

    const result = await sendOtpEmail({
      to: "donor@example.com",
      code: "123456",
      purpose: "VERIFY",
      fullName: "Asha Kulkarni",
    });

    expect(result.sent).toBe(false);
    expect(["dev-preview", "none"]).toContain(result.provider);
  });

  it("dispatches email via Resend HTTP API when RESEND_API_KEY is set", async () => {
    config.resendApiKey = "re_test_key_123";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => "{}",
    } as Response);
    globalThis.fetch = fetchMock;

    const result = await sendOtpEmail({
      to: "user@lifelink.health",
      code: "654321",
      purpose: "RESET",
      fullName: "Satvik",
    });

    expect(result).toEqual({ sent: true, provider: "resend" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.resend.com/emails");
  });

  it("dispatches email via Brevo HTTP API when BREVO_API_KEY is set", async () => {
    config.resendApiKey = "";
    config.brevoApiKey = "xkeysib-test-123";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      text: async () => "{}",
    } as Response);
    globalThis.fetch = fetchMock;

    const result = await sendOtpEmail({
      to: "user@lifelink.health",
      code: "112233",
      purpose: "VERIFY",
    });

    expect(result).toEqual({ sent: true, provider: "brevo" });
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://api.brevo.com/v3/smtp/email");
  });

  it("handles Resend API error gracefully without crashing auth route", async () => {
    config.resendApiKey = "re_bad_key";
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "Forbidden",
    } as Response);

    const result = await sendOtpEmail({
      to: "user@lifelink.health",
      code: "999111",
      purpose: "VERIFY",
    });

    expect(result.sent).toBe(false);
    expect(result.error).toContain("403");
  });

  it("allows internal test/demo domains in Disify validator", async () => {
    const res = await validateEmailWithDisify("donor@lifelink.demo");
    expect(res).toEqual({ valid: true, disposable: false });
  });
});
