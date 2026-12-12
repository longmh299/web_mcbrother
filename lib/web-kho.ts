// Đọc kho báo giá bên web kho. CHỈ chạy phía server (khoá không được lộ ra trình duyệt).
// Biến môi trường: WEB_KHO_API_URL (địa chỉ backend web kho), WEB_KHO_API_KEY (giống WEB_MC_API_KEY bên đó).
import { AiError } from "@/lib/ai-text";

export type KhoQuote = {
  id: string;
  title: string;
  machineCode: string | null;
  category: string | null;
  fileName: string;
  fileSize: number;
  createdAt: string;
  updatedAt: string;
};

async function call(path: string) {
  const base = process.env.WEB_KHO_API_URL?.trim().replace(/\/+$/, "");
  const key = process.env.WEB_KHO_API_KEY?.trim();
  if (!base || !key) throw new AiError("Chưa cấu hình WEB_KHO_API_URL / WEB_KHO_API_KEY", 500);
  let res: Response;
  try {
    res = await fetch(`${base}/api/integration/quotes${path}`, {
      headers: { "x-api-key": key },
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    throw new AiError("Không kết nối được web kho, thử lại sau ít phút.", 502);
  }
  if (!res.ok) throw new AiError(`Web kho trả lỗi ${res.status}`, 502);
  return res;
}

const safeId = (id: string) => {
  if (!/^[A-Za-z0-9_-]{6,60}$/.test(id)) throw new AiError("Mã báo giá không hợp lệ", 400);
  return id;
};

export async function listKhoQuotes(): Promise<KhoQuote[]> {
  return (await (await call("")).json()).items;
}
export async function getKhoQuote(id: string): Promise<KhoQuote> {
  return (await call(`/${safeId(id)}`)).json();
}
export async function downloadKhoQuote(id: string): Promise<Buffer> {
  return Buffer.from(await (await call(`/${safeId(id)}/file`)).arrayBuffer());
}
