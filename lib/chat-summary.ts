// Tóm tắt nhu cầu khách cho sales khi khách để lại SĐT. Lỗi hoặc quá lâu -> trả null, liên hệ vẫn lưu như cũ.
import { streamChatAI, type ChatMsg } from "@/lib/ai-text";

const HEAD = "TÓM TẮT NHU CẦU (AI ghi, xem chat bên dưới để chắc)";
const SEP = "\n\n---\n";

export function composeLead(summary: string | null, transcript: string) {
  return (summary ? `${HEAD}\n${summary}${SEP}${transcript}` : transcript).slice(0, 4900);
}

/** Lấy lại bản tóm tắt cũ, dùng khi lần tóm tắt mới bị lỗi. */
export function oldSummary(message: string | null | undefined) {
  if (!message?.startsWith(HEAD)) return null;
  return message.slice(HEAD.length + 1).split(SEP)[0] || null;
}

export async function summarizeLead(messages: ChatMsg[]): Promise<string | null> {
  const talk = messages.map((m) => `${m.role === "user" ? "Khách" : "Bot"}: ${m.content}`).join("\n").slice(-6000);
  const run = async () => {
    const stream = await streamChatAI({
      model: "claude-haiku-5-5",
      maxTokens: 1000,
      system: [
        {
          text: `Tóm tắt cuộc chat bán máy cho nhân viên sales trước khi gọi khách. Chỉ ghi điều KHÁCH đã nói, không suy đoán; máy bot gợi ý mà khách không hỏi tiếp thì không tính là khách quan tâm. Chưa nói thì ghi "chưa nói". Viết tiếng Việt, đúng 6 dòng, không markdown:
- Cần làm: ...
- Nguyên liệu / sản lượng: ...
- Máy quan tâm: ...
- Yêu cầu khác (điện, chỗ đặt, thời gian, ngân sách): ...
- Mức độ: hỏi thăm / muốn báo giá / cần gấp
- Nên hỏi khi gọi: ...`,
        },
      ],
      messages: [{ role: "user", content: talk }],
    });
    return (await new Response(stream).text()).trim().slice(0, 900) || null;
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([run(), new Promise<null>((ok) => (timer = setTimeout(() => ok(null), 12000)))]);
  } catch (e) {
    console.error("CHAT_SUMMARY_ERROR", e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
