// lib/contact-notify.ts
// Gửi email báo có liên hệ mới (dùng chung cho form liên hệ và chatbot tư vấn).
// Lỗi ở đây KHÔNG làm hỏng yêu cầu của khách: liên hệ đã được lưu DB trước đó.
import { Resend } from "resend";

/** Escape ký tự HTML để nội dung người dùng không thể chèn thẻ/link vào email. */
function esc(s: string | null | undefined) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}


function renderHtml(o: {
  name: string; email?: string; phone?: string; subject?: string; message: string;
  page?: string; ip?: string | null; ua?: string | null; adminUrl?: string;
}) {
  return `
  <div style="font-family:system-ui,Segoe UI,Arial,sans-serif">
    <h2>Liên hệ mới từ website</h2>
    <p><b>Họ tên:</b> ${esc(o.name)}</p>
    ${o.phone ? `<p><b>Điện thoại:</b> ${esc(o.phone)}</p>` : ""}
    ${o.email ? `<p><b>Email:</b> ${esc(o.email)}</p>` : ""}
    ${o.subject ? `<p><b>Tiêu đề:</b> ${esc(o.subject)}</p>` : ""}
    ${o.page ? `<p><b>Gửi từ trang:</b> ${esc(o.page)}</p>` : ""}
    <p><b>Nội dung:</b></p>
    <pre style="white-space:pre-wrap;background:#f8fafc;padding:12px;border-radius:8px">${esc(o.message)}</pre>
    ${o.adminUrl ? `<p><a href="${esc(o.adminUrl)}">Mở trang quản lý liên hệ</a></p>` : ""}
    <hr/>
    <p style="color:#64748b"><small>IP: ${esc(o.ip ?? "-")} | UA: ${esc(o.ua ?? "-")}</small></p>
  </div>`;
}

/** Gửi email thông báo. Lỗi ở đây KHÔNG làm hỏng yêu cầu của khách (liên hệ đã lưu DB). */
export async function notifyByEmail(o: Parameters<typeof renderHtml>[0]) {
  const apiKey = process.env.RESEND_API_KEY;
  const toList = (process.env.CONTACT_TO_EMAIL || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (!apiKey || !toList.length) {
    console.error("CONTACT_EMAIL_SKIPPED: thiếu RESEND_API_KEY hoặc CONTACT_TO_EMAIL");
    return;
  }

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: process.env.MAIL_FROM || "MCBROTHER <onboarding@resend.dev>",
      to: toList,
      ...(o.email ? { replyTo: o.email } : {}),
      subject: `📩 Liên hệ mới: ${o.subject || o.name}${o.phone ? ` – ${o.phone}` : ""}`,
      html: renderHtml(o),
    });
    if (error) console.error("RESEND_ERROR", error);
  } catch (e) {
    console.error("RESEND_EXCEPTION", e);
  }
}

