// Chọn máy theo NHU CẦU: cho AI đọc danh mục và chọn, để "làm bắp rời khỏi cùi" vẫn ra máy tách hạt.
// Lỗi hoặc quá lâu -> trả mảng rỗng, route vẫn còn cách dò từ khoá.
import { streamChatAI, type ChatMsg } from "@/lib/ai-text";
import type { getCatalog } from "@/lib/chatbot-knowledge";

type Item = Awaited<ReturnType<typeof getCatalog>>["items"][number];
const TIMEOUT_MS = 6000;

export function parsePick(text: string, items: Item[], limit = 5) {
  const nums: number[] = (text.match(/\[[\d,\s]*\]/)?.[0].match(/\d+/g) || []).map(Number);
  return [...new Set(nums)].flatMap((n) => (items[n] ? [items[n]] : [])).slice(0, limit);
}

export async function aiPickProducts(items: Item[], messages: ChatMsg[]): Promise<Item[]> {
  if (!items.length) return [];
  const list = items.map((p, i) => `${i}|${p.name}|${p.category}|${p.short.slice(0, 80)}`).join("\n");
  const talk = messages.slice(-6).map((m) => `${m.role === "user" ? "Khách" : "Bot"}: ${m.content.slice(0, 400)}`).join("\n");

  const run = async () => {
    const stream = await streamChatAI({
      model: "claude-haiku-5-5", // luôn dùng bản rẻ, kể cả khi CHATBOT_MODEL đổi sang bản đắt hơn
      maxTokens: 1000,
      system: [
        { text: "Chọn máy trong danh mục đáp ứng nhu cầu khách đang nói tới (hiểu theo công việc cần làm, không chỉ khớp chữ). Khách cần nhiều công đoạn thì chọn máy cho TỪNG công đoạn (cả đóng gói); khách đã đổi ý thì chỉ chọn theo nhu cầu mới nhất. Chỉ trả về mảng JSON số thứ tự, tối đa 5, hợp nhất đứng trước. Không máy nào hợp thì trả []." },
        { text: `DANH MỤC (số|tên|nhóm|mô tả):\n${list}`, cache: true },
      ],
      messages: [{ role: "user", content: talk }],
    });
    return parsePick(await new Response(stream).text(), items);
  };

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([run(), new Promise<Item[]>((ok) => (timer = setTimeout(() => ok([]), TIMEOUT_MS)))]);
  } catch (e) {
    console.error("CHAT_PICK_ERROR", e);
    return [];
  } finally {
    clearTimeout(timer);
  }
}
