import nodemailer from "nodemailer";
import { config } from "../config";

export type OtpPurpose = "VERIFY" | "RESET";
export type MailDeliveryProvider = "resend" | "smtp" | "dev-preview" | "none";

export interface SendOtpEmailParams {
  to: string;
  code: string;
  purpose: OtpPurpose;
  fullName?: string;
}

export interface SendOtpEmailResult {
  sent: boolean;
  provider: MailDeliveryProvider;
  error?: string;
}

function buildOtpContent({ code, purpose, fullName }: Omit<SendOtpEmailParams, "to">) {
  const greetingName = fullName?.trim() || "there";
  const subject =
    purpose === "VERIFY"
      ? "Verify your LifeLink — Blood Connect account"
      : "Reset your LifeLink — Blood Connect password";
  const actionText =
    purpose === "VERIFY"
      ? "Use this one-time verification code to confirm your email address on LifeLink — Blood Connect:"
      : "Use this one-time security code to reset your password on LifeLink — Blood Connect:";

  const text = [
    `Hello ${greetingName},`,
    "",
    actionText,
    "",
    `OTP Code: ${code}`,
    "",
    "This code expires in 15 minutes. If you did not request this, you can safely ignore this email.",
    "",
    "— LifeLink — Blood Connect",
  ].join("\n");

  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #f2d5d7; border-radius: 16px; background: #ffffff; color: #1a1d21;">
      <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 18px;">
        <span style="display: inline-block; width: 14px; height: 14px; border-radius: 999px; background: #c0161f;"></span>
        <strong style="font-size: 18px; color: #1a1d21;">LifeLink — Blood Connect</strong>
      </div>
      <p style="margin: 0 0 12px; font-size: 14px; line-height: 1.5;">Hello ${escapeHtml(greetingName)},</p>
      <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.5; color: #4b5563;">${actionText}</p>
      <div style="margin: 0 0 20px; padding: 16px 20px; border-radius: 12px; background: #fef2f2; border: 1px solid #fecaca; text-align: center;">
        <span style="font-size: 28px; font-weight: 800; letter-spacing: 0.28em; color: #b91c1c;">${escapeHtml(code)}</span>
      </div>
      <p style="margin: 0; font-size: 12px; line-height: 1.5; color: #6b7280;">
        This code expires in 15 minutes. Never share your OTP with anyone. If you did not request this email, please ignore it.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function sendOtpEmail(params: SendOtpEmailParams): Promise<SendOtpEmailResult> {
  const { subject, text, html } = buildOtpContent(params);

  // 1. Prefer Resend HTTPS API when RESEND_API_KEY is configured
  if (config.resendApiKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.resendApiKey}`,
        },
        body: JSON.stringify({
          from: config.mailFrom,
          to: [params.to],
          subject,
          text,
          html,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        return { sent: true, provider: "resend" };
      }
      const errBody = await resp.text().catch(() => "");
      console.warn(`Resend OTP email failed (${resp.status}): ${errBody.slice(0, 160)}`);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: `Resend API error (${resp.status})`,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Resend request failed";
      console.warn("Resend OTP email exception:", message);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: message,
      };
    }
  }

  // 2. Fall back to standard SMTP transport when SMTP credentials are configured
  if (config.smtpHost && config.smtpUser && config.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: config.smtpHost,
        port: config.smtpPort,
        secure: config.smtpSecure,
        auth: {
          user: config.smtpUser,
          pass: config.smtpPass,
        },
      });
      await transporter.sendMail({
        from: config.mailFrom,
        to: params.to,
        subject,
        text,
        html,
      });
      return { sent: true, provider: "smtp" };
    } catch (err) {
      const message = err instanceof Error ? err.message : "SMTP send failed";
      console.warn("SMTP OTP email exception:", message);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: message,
      };
    }
  }

  // 3. Safe unconfigured fallback (dev preview in local/test, silent no-op in unconfigured prod)
  return {
    sent: false,
    provider: config.allowDevOtpPreview ? "dev-preview" : "none",
  };
}
