import "server-only";

// Email notifications via Resend (https://resend.com).
// Gracefully no-ops when RESEND_API_KEY is not configured, so the product works
// out of the box without an email provider.

export function emailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

interface SendArgs {
  to: string;
  subject: string;
  html: string;
}

export async function sendEmail({ to, subject, html }: SendArgs): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;
  const from = process.env.EMAIL_FROM || "Statusbeat <onboarding@resend.dev>";
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to, subject, html }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function submissionEmailHtml(formName: string, data: Record<string, unknown>, appUrl: string): string {
  const rows = Object.entries(data)
    .map(
      ([k, v]) =>
        `<tr><td style="padding:6px 12px;color:#64748b;font-weight:600;vertical-align:top">${escapeHtml(k)}</td><td style="padding:6px 12px;color:#0f172a">${escapeHtml(String(v))}</td></tr>`
    )
    .join("");
  return `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto">
    <h2 style="color:#0f172a">New submission · ${escapeHtml(formName)}</h2>
    <table style="border-collapse:collapse;width:100%;border:1px solid #e2e8f0;border-radius:8px">${rows}</table>
    <p style="margin-top:16px"><a href="${appUrl}/dashboard" style="color:#4f46e5">View in dashboard →</a></p>
  </div>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
