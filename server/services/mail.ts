import nodemailer from "nodemailer";
import { config } from "../config";

export type OtpPurpose = "VERIFY" | "RESET";
export type MailDeliveryProvider = "resend" | "brevo" | "sendgrid" | "smtp" | "dev-preview" | "none";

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

export interface EmailCheckResult {
  valid: boolean;
  disposable: boolean;
  reason?: string;
}

/**
 * Checks email format and disposable domains via public-apis Disify REST API
 * (https://www.disify.com/api/email/{email}, no API key required, HTTPS).
 * Never blocks legitimate signups when offline or when using internal .demo/.test domains.
 */
export async function validateEmailWithDisify(email: string): Promise<EmailCheckResult> {
  const normalized = email.trim().toLowerCase();
  if (
    process.env.NODE_ENV === "test" ||
    normalized.endsWith(".demo") ||
    normalized.endsWith(".test") ||
    normalized.endsWith(".local")
  ) {
    return { valid: true, disposable: false };
  }

  try {
    const resp = await fetch(`https://www.disify.com/api/email/${encodeURIComponent(normalized)}`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!resp.ok) {
      return { valid: true, disposable: false };
    }
    const data = (await resp.json()) as {
      format?: boolean;
      disposable?: boolean;
      dns?: boolean;
    };
    if (data.format === false) {
      return { valid: false, disposable: false, reason: "Please enter a valid email address." };
    }
    if (data.disposable === true) {
      return {
        valid: false,
        disposable: true,
        reason: "Temporary/disposable email addresses cannot be used on LifeLink.",
      };
    }
    return { valid: true, disposable: false };
  } catch {
    // Offline or upstream timeout: fall back cleanly without blocking registration
    return { valid: true, disposable: false };
  }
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

function extractEmailAddress(fromHeader: string): string {
  const match = fromHeader.match(/<([^>]+)>/);
  return (match ? match[1] : fromHeader).trim();
}

export async function sendOtpEmail(params: SendOtpEmailParams): Promise<SendOtpEmailResult> {
  const { subject, text, html } = buildOtpContent(params);
  const senderEmail = extractEmailAddress(config.mailFrom);

  // 1. Resend HTTPS API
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

  // 2. Brevo (Sendinblue) Free API v3 (public-apis/public-apis)
  if (config.brevoApiKey) {
    try {
      const resp = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": config.brevoApiKey,
        },
        body: JSON.stringify({
          sender: { name: config.mailFromName, email: senderEmail },
          to: [{ email: params.to, name: params.fullName || params.to }],
          subject,
          textContent: text,
          htmlContent: html,
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        return { sent: true, provider: "brevo" };
      }
      const errBody = await resp.text().catch(() => "");
      console.warn(`Brevo OTP email failed (${resp.status}): ${errBody.slice(0, 160)}`);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: `Brevo API error (${resp.status})`,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Brevo request failed";
      console.warn("Brevo OTP email exception:", message);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: message,
      };
    }
  }

  // 3. SendGrid Free API v3 (public-apis/public-apis)
  if (config.sendgridApiKey) {
    try {
      const resp = await fetch("https://api.sendgrid.com/v3/mail/send", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.sendgridApiKey}`,
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: params.to }] }],
          from: { email: senderEmail, name: config.mailFromName },
          subject,
          content: [
            { type: "text/plain", value: text },
            { type: "text/html", value: html },
          ],
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        return { sent: true, provider: "sendgrid" };
      }
      const errBody = await resp.text().catch(() => "");
      console.warn(`SendGrid OTP email failed (${resp.status}): ${errBody.slice(0, 160)}`);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: `SendGrid API error (${resp.status})`,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "SendGrid request failed";
      console.warn("SendGrid OTP email exception:", message);
      return {
        sent: false,
        provider: config.allowDevOtpPreview ? "dev-preview" : "none",
        error: message,
      };
    }
  }

  // 4. Standard SMTP transport (Gmail App Password / custom SMTP)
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

  // 5. Unconfigured fallback
  return {
    sent: false,
    provider: config.allowDevOtpPreview ? "dev-preview" : "none",
  };
}
