// lib/ai-text.ts — ✅ MỚI: gọi AI sinh chữ, dùng chung cho các route /api/ai/*
//   Có ANTHROPIC_API_KEY -> dùng Claude (mặc định claude-haiku-5-5, đổi bằng ANTHROPIC_MODEL)
//   Không có -> dùng OpenAI như cũ (OPENAI_API_KEY, gpt-4o-mini)
//   Không có key nào -> aiProvider() trả null
// CHỈ chạy phía server (key nằm trong biến môi trường, không lộ ra trình duyệt).

export type AiProvider = "claude" | "openai";

export function aiProvider(): AiProvider | null {
  if (process.env.ANTHROPIC_API_KEY?.trim()) return "claude";
  if (process.env.OPENAI_API_KEY?.trim()) return "openai";
  return null;
}

export class AiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

/** Gửi 1 câu lệnh, trả về chữ AI viết. json=true -> yêu cầu AI chỉ trả JSON. */
export async function askAI(opts: { prompt: string; maxTokens: number; temperature?: number; json?: boolean; blocks?: unknown[]; model?: string }): Promise<{ text: string; provider: AiProvider }> {
  const provider = aiProvider();
  if (!provider) throw new AiError("no-key", 500);
  const temperature = opts.temperature ?? 0.5;

  if (provider === "claude") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(),
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: opts.model || process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-5-5",
        // ✅ model Claude mới có thể "suy nghĩ" trước khi viết, phần đó cũng tính vào max_tokens
        //    -> cho dư (chỉ trả tiền phần thật sự dùng), tránh hết lượt trước khi kịp viết câu trả lời
        max_tokens: Math.max(opts.maxTokens * 4, 2048),
        // ✅ không gửi temperature: các model Claude mới báo lỗi 400 "temperature is deprecated"
        ...(opts.json ? { system: "Chỉ trả về đúng 1 đối tượng JSON hợp lệ, không thêm chữ nào khác, không bọc trong ```." } : {}),
        messages: [{ role: "user", content: opts.blocks?.length ? [...opts.blocks, { type: "text", text: opts.prompt }] : opts.prompt }],
      }),
    });
    const data: any = await res.json().catch(() => null);
    if (!res.ok) throw new AiError(`Claude ${res.status}: ${String(data?.error?.message || "lỗi").slice(0, 160)}`);
    const text = (data?.content || []).filter((c: any) => c?.type === "text").map((c: any) => c.text).join("");
    if (!text.trim()) {
      const kinds = (data?.content || []).map((c: any) => c?.type).join(",") || "không có";
      throw new AiError(`Claude không trả chữ (stop_reason: ${data?.stop_reason}, nội dung: ${kinds})`);
    }
    return { text: opts.json ? extractJson(text) : text, provider };
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "user", content: opts.prompt }],
      temperature,
      max_tokens: opts.maxTokens,
      ...(opts.json ? { response_format: { type: "json_object" } } : {}),
    }),
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(`OpenAI ${res.status}: ${String(data?.error?.message || "lỗi").slice(0, 160)}`);
  return { text: String(data?.choices?.[0]?.message?.content || ""), provider };
}

/** Lấy đoạn {...} trong câu trả lời (phòng khi AI vẫn bọc ```json hoặc thêm chữ) */
function extractJson(t: string) {
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  return a >= 0 && b > a ? t.slice(a, b + 1) : "{}";
}
/* ===================== CHAT NHIỀU LƯỢT (chatbot tư vấn) ===================== */

export type ChatMsg = { role: "user" | "assistant"; content: string };
/** Một khối lời dặn hệ thống. cache=true: khối cố định, Claude lưu cache -> rẻ & nhanh hơn ở các tin sau */
export type SystemBlock = { text: string; cache?: boolean };

/**
 * Gọi AI với cả lịch sử chat, trả về luồng chữ (stream) để hiện dần như đang gõ.
 * Claude: stream thật. OpenAI: chờ trả lời xong rồi đẩy 1 lần.
 */
export async function streamChatAI(opts: {
  system: SystemBlock[];
  messages: ChatMsg[];
  maxTokens: number;
  model?: string;
}): Promise<ReadableStream<Uint8Array>> {
  const provider = aiProvider();
  if (!provider) throw new AiError("no-key", 500);
  const enc = new TextEncoder();

  if (provider === "claude") {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(),
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: opts.model || process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-5-5",
        max_tokens: opts.maxTokens,
        stream: true,
        system: opts.system.map((b) => ({
          type: "text",
          text: b.text,
          ...(b.cache ? { cache_control: { type: "ephemeral" } } : {}),
        })),
        messages: opts.messages,
      }),
    });
    if (!res.ok || !res.body) {
      const data: any = await res.json().catch(() => null);
      throw new AiError(`Claude ${res.status}: ${String(data?.error?.message || "lỗi").slice(0, 160)}`);
    }

    // Đọc SSE của Claude, chỉ lấy phần chữ (text_delta)
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    return new ReadableStream<Uint8Array>({
      async pull(controller) {
        while (true) {
          const nl = buf.indexOf("\n");
          if (nl >= 0) {
            const line = buf.slice(0, nl).trim();
            buf = buf.slice(nl + 1);
            if (!line.startsWith("data:")) continue;
            try {
              const ev = JSON.parse(line.slice(5));
              if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta" && ev.delta.text) {
                controller.enqueue(enc.encode(ev.delta.text));
                return;
              }
              if (ev.type === "message_delta" && ev.delta?.stop_reason && ev.delta.stop_reason !== "end_turn") {
                console.warn("CHAT_STOP", ev.delta.stop_reason);
              }
              if (ev.type === "error") {
                console.error("CHAT_STREAM_ERROR", ev.error);
                controller.close();
                return;
              }
            } catch {}
            continue;
          }
          const { value, done } = await reader.read();
          if (done) {
            controller.close();
            return;
          }
          buf += dec.decode(value, { stream: true });
        }
      },
      cancel() {
        reader.cancel().catch(() => {});
      },
    });
  }

  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: opts.system.map((b) => b.text).join("\n\n") }, ...opts.messages],
      temperature: 0.4,
      max_tokens: opts.maxTokens,
    }),
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(`OpenAI ${res.status}: ${String(data?.error?.message || "lỗi").slice(0, 160)}`);
  const text = String(data?.choices?.[0]?.message?.content || "");
  return new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(enc.encode(text));
      c.close();
    },
  });
}
