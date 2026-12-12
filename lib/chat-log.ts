// Lưu mọi cuộc chat + gom câu "bot bí". Lỗi ở đây KHÔNG được làm hỏng việc trả lời khách.
import { prisma } from "@/lib/prisma";
import { splitReply } from "@/lib/chat-extras";

export type LogMsg = { r: "user" | "assistant"; c: string; t: string };
const MAX_STORED = 80;

export async function appendChat(
  id: string | null,
  add: { r: "user" | "assistant"; c: string },
  extra: { page?: string; phone?: string | null; unanswered?: string } = {}
) {
  if (!id) return;
  try {
    const old = await prisma.chatSession.findUnique({ where: { id }, select: { messages: true, unanswered: true } });
    const messages = [...((old?.messages as LogMsg[]) || []), { ...add, c: add.c.slice(0, 3000), t: new Date().toISOString() }].slice(-MAX_STORED);
    const unanswered = [...(old?.unanswered || []), ...(extra.unanswered ? [extra.unanswered.slice(0, 500)] : [])].slice(-20);
    const data = { messages, unanswered, ...(extra.phone ? { phone: extra.phone } : {}), ...(extra.page ? { page: extra.page } : {}) };
    await prisma.chatSession.upsert({ where: { id }, update: data, create: { id, ...data } });
  } catch (e) {
    console.error("CHAT_LOG_ERROR", e);
  }
}

/** Giấu đánh dấu [[BI: lý do]] mà AI gắn cuối câu trả lời, không để khách thấy (kể cả khi bị cắt giữa 2 mảnh stream). */
export function markerFilter() {
  let buf = "";
  return {
    push(chunk: string) {
      buf += chunk;
      let cut = buf.indexOf("[[");
      if (cut < 0) cut = buf.endsWith("[") ? buf.length - 1 : buf.length;
      const out = buf.slice(0, cut);
      buf = buf.slice(cut);
      return out;
    },
    end() {
      const m = buf.match(/\[\[\s*BI\s*:\s*([\s\S]*?)(?:\]\]|$)/i);
      const rest = m ? buf.replace(/\[\[\s*BI\s*:[\s\S]*?(?:\]\]|$)/i, "") : buf;
      buf = "";
      return { rest: rest.trimEnd(), reason: m ? m[1].trim() || "không rõ" : null };
    },
  };
}

/**
 * Chuyển câu trả lời của AI cho khách (giấu đánh dấu "bí"). AI trả rỗng hoặc đứt giữa chừng khi chưa có chữ nào
 * thì hỏi lại 1 lần; vẫn rỗng thì gửi câu dự phòng và ghi vào "bot bí".
 */
export function answerStream(
  ask: () => Promise<ReadableStream<Uint8Array>>,
  first: ReadableStream<Uint8Array>,
  fallback: string,
  done: (answer: string, reason: string | null) => Promise<void>
) {
  return new ReadableStream<Uint8Array>({
    async start(c) {
      const enc = new TextEncoder();
      let answer = "";
      let reason: string | null = null;
      const send = (text: string) => {
        if (!text) return;
        answer += text;
        try {
          c.enqueue(enc.encode(text));
        } catch {} // khách đóng khung chat: vẫn lưu lại bên dưới
      };
      for (let attempt = 0; attempt < 2 && !splitReply(answer).text.trim(); attempt++) {
        const filter = markerFilter();
        const dec = new TextDecoder();
        try {
          const reader = (attempt ? await ask() : first).getReader();
          for (;;) {
            const { value, done: end } = await reader.read();
            if (end) break;
            send(filter.push(dec.decode(value, { stream: true })));
          }
        } catch (e) {
          console.error("CHAT_STREAM_FAIL", e);
        }
        const last = filter.end();
        send(last.rest);
        reason = last.reason ?? reason;
        if (!splitReply(answer).text.trim()) console.warn("CHAT_EMPTY_ANSWER lần", attempt + 1);
      }
      if (!splitReply(answer).text.trim()) {
        send(fallback);
        reason = "bot trả lời rỗng (lỗi AI)";
      }
      await done(answer, reason);
      try {
        c.close();
      } catch {}
    },
  });
}
