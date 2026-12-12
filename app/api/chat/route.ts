// app/api/chat/route.ts
// Chatbot tư vấn trên website: nhận lịch sử chat -> trả lời bằng AI (stream chữ hiện dần).
//  - Kiến thức lấy từ sản phẩm thật trong DB (lib/chatbot-knowledge.ts), không báo giá, không bịa thông số
//  - Khách gõ số điện thoại trong chat -> tự lưu thành 1 liên hệ (Admin > Liên hệ) + gửi email báo như form liên hệ
//    Các tin nhắn sau đó được cập nhật vào cùng liên hệ đó để sales đọc đủ cuộc trò chuyện.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { isBotUA } from "@/lib/track-filter";
import { notifyByEmail } from "@/lib/contact-notify";
import { streamChatAI, aiProvider, type ChatMsg } from "@/lib/ai-text";
import { getCatalog, searchProducts, productDetails, systemRules } from "@/lib/chatbot-knowledge";
import { SITE } from "@/lib/site";
import { appendChat, markerFilter } from "@/lib/chat-log";
import { aiPickProducts } from "@/lib/chatbot-pick";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_TURNS = 20; // chỉ gửi 20 tin gần nhất cho AI
const MAX_LEN = 1500; // độ dài tối đa 1 tin nhắn
const RATE_LIMIT = 40; // tối đa 40 tin / 15 phút / IP
const RATE_WINDOW = 15 * 60 * 1000;
const FALLBACK = `Xin lỗi anh/chị, hệ thống tư vấn tự động đang bận. Anh/chị vui lòng gọi hotline ${SITE.phoneDisplay} hoặc nhắn Zalo ${SITE.phoneDisplay} để được tư vấn ngay ạ.`;

/** Tìm số điện thoại Việt Nam trong 1 đoạn chữ (cho phép dấu cách, chấm, gạch) */
function findPhone(text: string): string | null {
  const m = text.match(/(?:\+?84|0)(?:[\s.\-]?\d){8,10}/g);
  if (!m) return null;
  for (const raw of m) {
    let d = raw.replace(/\D/g, "");
    if (d.startsWith("84")) d = "0" + d.slice(2);
    if (/^0\d{9,10}$/.test(d)) return d;
  }
  return null;
}

function cleanMessages(input: unknown): ChatMsg[] {
  if (!Array.isArray(input)) return [];
  const out: ChatMsg[] = [];
  for (const m of input.slice(-MAX_TURNS * 2)) {
    const role = m?.role === "assistant" ? "assistant" : m?.role === "user" ? "user" : null;
    const content = String(m?.content ?? "").trim().slice(0, MAX_LEN);
    if (!role || !content) continue;
    // gộp 2 tin liền nhau cùng người gửi (API yêu cầu luân phiên)
    if (out.length && out[out.length - 1].role === role) out[out.length - 1].content += "\n" + content;
    else out.push({ role, content });
  }
  // tin đầu phải là của khách (bỏ lời chào mở đầu của bot)
  while (out.length && out[0].role !== "user") out.shift();
  return out.slice(-MAX_TURNS);
}

function transcript(msgs: ChatMsg[]) {
  return msgs.map((m) => `${m.role === "user" ? "Khách" : "Bot"}: ${m.content}`).join("\n\n").slice(0, 4900);
}

const isUuid = (s: unknown) => typeof s === "string" && /^[0-9a-f-]{36}$/i.test(s);

export async function POST(req: Request) {
  const ua = req.headers.get("user-agent") || "";
  if (isBotUA(ua)) return NextResponse.json({ ok: false }, { status: 403 });

  const ip = clientIp(req.headers);
  if (!rateLimit(`chat:${ip}`, RATE_LIMIT, RATE_WINDOW)) {
    return NextResponse.json(
      { ok: false, error: `Anh/chị nhắn hơi nhanh, vui lòng thử lại sau ít phút hoặc gọi ${SITE.phoneDisplay} ạ.` },
      { status: 429 }
    );
  }

  const j = await req.json().catch(() => null);
  const messages = cleanMessages(j?.messages);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ ok: false, error: "Tin nhắn trống" }, { status: 400 });
  }
  const page = String(j?.page ?? "").slice(0, 300);
  const userText = messages.filter((m) => m.role === "user").map((m) => m.content).join("\n");

  // lưu câu của khách ngay, lỡ AI lỗi vẫn còn
  const sessionId = isUuid(j?.sessionId) ? (j.sessionId as string) : null;
  const question = messages[messages.length - 1].content;
  await appendChat(sessionId, { r: "user", c: question }, { page: page || undefined, phone: findPhone(question) });
  const logFallback = () =>
    appendChat(sessionId, { r: "assistant", c: FALLBACK }, { unanswered: `${question} → bot lỗi, không trả lời được` });

  /* ---------- 1) Lưu liên hệ khi khách để lại SĐT ---------- */
  let leadId: string | null = isUuid(j?.leadId) ? j.leadId : null;
  try {
    if (leadId) {
      // cập nhật cuộc trò chuyện vào liên hệ đã lưu (chỉ liên hệ do chatbot tạo, trong 3 giờ)
      await prisma.contactMessage.updateMany({
        where: { id: leadId, subject: { startsWith: "Chatbot" }, createdat: { gt: new Date(Date.now() - 3 * 3600_000) } },
        data: { message: transcript(messages) },
      });
    } else {
      const phone = findPhone(userText);
      if (phone) {
        const site = (process.env.SITE_URL || "").replace(/\/$/, "");
        const data = {
          name: "Khách chat trên web",
          phone,
          subject: `Chatbot tư vấn – ${phone}`,
          message: transcript(messages),
          page: page || undefined,
          ip,
          useragent: ua.slice(0, 300),
        };
        const saved = await prisma.contactMessage.create({ data, select: { id: true } });
        leadId = saved.id;
        // email báo: không chờ, lỗi không ảnh hưởng khách
        notifyByEmail({ ...data, ua: data.useragent, adminUrl: site ? `${site}/admin/lien-he` : undefined }).catch(() => {});
      }
    }
  } catch (e) {
    console.error("CHAT_LEAD_ERROR", e);
  }

  const headers: Record<string, string> = {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store",
    ...(leadId ? { "x-lead-id": leadId } : {}),
  };

  if (!aiProvider()) {
    await logFallback();
    return new Response(FALLBACK, { status: 200, headers });
  }

  /* ---------- 2) Chuẩn bị kiến thức sản phẩm ---------- */
  try {
    const catalog = await getCatalog();

    // máy ở trang khách đang xem
    const slug = page.match(/^\/san-pham\/([^/?#]+)/)?.[1];
    const current = slug ? catalog.items.find((p) => p.slug === decodeURIComponent(slug)) : undefined;

    // ưu tiên tin mới nhất của khách, rồi tới cả cuộc trò chuyện
    const last = messages[messages.length - 1].content;
    const picked = [
      ...(current ? [current] : []),
      // AI chọn theo nhu cầu trước, dò từ khoá làm dự phòng
      ...(await aiPickProducts(catalog.items, messages)),
      ...searchProducts(catalog.items, last, 5),
      ...searchProducts(catalog.items, userText, 5),
    ];
    const ids = [...new Set(picked.map((p) => p.id))].slice(0, 6);
    const details = await productDetails(ids);

    const dynamicCtx = [
      current ? `Khách đang xem trang sản phẩm: ${current.name} (/san-pham/${current.slug}).` : page ? `Khách đang ở trang: ${page}` : "",
      leadId ? "Khách ĐÃ để lại số điện thoại trong cuộc trò chuyện này — không xin lại số." : "",
      details
        ? `THÔNG SỐ CHI TIẾT (chỉ được dùng thông tin này khi nói về thông số):\n${details}`
        : "THÔNG SỐ CHI TIẾT: chưa tìm thấy máy khớp câu hỏi — hãy hỏi thêm nhu cầu hoặc gợi ý từ danh mục, không tự nêu thông số.",
    ]
      .filter(Boolean)
      .join("\n\n");

    const stream = await streamChatAI({
      model: process.env.CHATBOT_MODEL?.trim() || undefined,
      maxTokens: 900,
      system: [
        { text: systemRules() },
        { text: `DANH MỤC SẢN PHẨM ĐANG BÁN TRÊN WEB (tên | link):\n${catalog.text}`, cache: true },
        { text: dynamicCtx },
      ],
      messages,
    });
    // chuyển tiếp cho khách, giấu đánh dấu "bí", xong thì lưu câu trả lời
    const filter = markerFilter();
    const dec = new TextDecoder();
    const enc = new TextEncoder();
    let answer = "";
    const send = (c: TransformStreamDefaultController<Uint8Array>, text: string) => {
      if (!text) return;
      answer += text;
      c.enqueue(enc.encode(text));
    };
    const logged = stream.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, c) {
          send(c, filter.push(dec.decode(chunk, { stream: true })));
        },
        async flush(c) {
          const { rest, reason } = filter.end();
          send(c, rest);
          await appendChat(sessionId, { r: "assistant", c: answer }, reason ? { unanswered: `${question} → ${reason}` } : {});
        },
      })
    );
    return new Response(logged, { status: 200, headers });
  } catch (e) {
    console.error("CHAT_API_ERROR", e);
    await logFallback();
    return new Response(FALLBACK, { status: 200, headers });
  }
}
