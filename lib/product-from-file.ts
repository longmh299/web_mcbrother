// lib/product-from-file.ts
// Đọc file báo giá (.docx / .pdf / .xlsx / ảnh / .txt) → nhờ Claude viết sẵn nội dung
// cho form "Thêm sản phẩm". CHỈ chạy phía server.
//
// Luồng: trình duyệt upload file lên Cloudinary (raw) → route /api/ai/product-from-file
// tải file về → hàm ở đây trích nội dung → gọi Claude → trả JSON để điền form.
// Không lưu gì vào DB: admin đọc lại, sửa, chọn ảnh rồi mới bấm Tạo.

import mammoth from "mammoth";
import readXlsxFile from "read-excel-file/node";
import { v2 as cloudinary } from "cloudinary";
import { slugify } from "@/lib/slug";
import { AiError } from "@/lib/ai-text";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME!,
  api_key: process.env.CLOUDINARY_API_KEY!,
  api_secret: process.env.CLOUDINARY_API_SECRET!,
  secure: true,
});

/* ===================== Kiểu dữ liệu ===================== */

export type AiProductDraft = {
  name: string;
  slug: string;
  sku: string;
  short: string;
  descriptionHtml: string;
  power: string;
  voltage: string;
  weight: string;
  dimensions: string;
  functions: string;
  material: string;
  warranty: string;
  attributes: { name: string; value: string }[];
  faqs: { question: string; answer: string }[];
  metaTitle: string;
  metaDescription: string;
  categoryId: number | null;
  needsConfirm: string[];
  notes: string[];
};

type ClaudeBlock =
  | { type: "text"; text: string }
  | { type: "document"; source: { type: "base64"; media_type: "application/pdf"; data: string } }
  | { type: "image"; source: { type: "base64"; media_type: string; data: string } };

export const ACCEPT_EXT = ["docx", "pdf", "xlsx", "txt", "md", "csv", "jpg", "jpeg", "png", "webp"] as const;
const IMAGE_MIME: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp" };

/* ===================== 1. Trích nội dung file ===================== */

export type Extracted = {
  /** khối gửi cho Claude (chữ / PDF / ảnh) */
  blocks: ClaudeBlock[];
  /** ảnh lấy ra từ file .docx, đã upload Cloudinary — để admin chọn */
  images: { url: string; alt: string }[];
};

export async function extractFile(buf: Buffer, fileName: string, opts: { skipImages?: boolean } = {}): Promise<Extracted> {
  const ext = (fileName.split(".").pop() || "").toLowerCase();

  if (ext === "doc" || ext === "xls") {
    throw new AiError("File Word/Excel đời cũ (.doc/.xls) chưa đọc được. Mở file rồi 'Lưu thành' .docx / .xlsx hoặc xuất PDF.", 400);
  }

  if (ext === "docx") {
    const images: { url: string; alt: string }[] = [];
    const uploads: Promise<void>[] = [];
    const { value: html } = await mammoth.convertToHtml(
      { buffer: buf },
      {
        convertImage: mammoth.images.imgElement(async (img) => {
          const b64 = await img.read("base64");
          // bỏ ảnh quá nhỏ (icon, logo, chữ ký) — dưới ~6KB
          if (!opts.skipImages && b64.length > 8000) {
            uploads.push(
              cloudinary.uploader
                .upload(`data:${img.contentType};base64,${b64}`, { folder: "mcbrother/products", resource_type: "image" })
                .then((r) => {
                  images.push({ url: r.secure_url, alt: "" });
                })
                .catch(() => {})
            );
          }
          return { src: "" };
        }),
      }
    );
    await Promise.all(uploads);
    const text = html
      .replace(/<img[^>]*>/gi, "")
      .replace(/<(\/?)(table|tr|td|th|thead|tbody|h[1-6]|ul|ol|li)[^>]*>/gi, "<$1$2>")
      .replace(/<(?!\/?(table|tr|td|th|thead|tbody|h[1-6]|ul|ol|li|p|br|strong|b)\b)[^>]+>/gi, "")
      .replace(/\s+/g, " ")
      .slice(0, 60000);
    return { blocks: [{ type: "text", text: `NỘI DUNG FILE "${fileName}" (đã chuyển sang HTML):\n${text}` }], images };
  }

  if (ext === "pdf") {
    if (buf.length > 30 * 1024 * 1024) throw new AiError("File PDF lớn quá 30MB.", 400);
    return {
      blocks: [{ type: "document", source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") } }],
      images: [],
    };
  }

  if (ext === "xlsx") {
    const sheets = await readXlsxFile(buf);
    const text = sheets
      .map((s) => `--- Sheet "${s.sheet}" ---\n` + s.data.map((row) => row.map((c) => (c == null ? "" : String(c))).join(" | ")).join("\n"))
      .join("\n\n")
      .slice(0, 60000);
    return { blocks: [{ type: "text", text: `NỘI DUNG FILE "${fileName}" (bảng tính):\n${text}` }], images: [] };
  }

  if (ext in IMAGE_MIME) {
    if (buf.length > 5 * 1024 * 1024) throw new AiError("Ảnh lớn quá 5MB, hãy giảm dung lượng rồi thử lại.", 400);
    return { blocks: [{ type: "image", source: { type: "base64", media_type: IMAGE_MIME[ext], data: buf.toString("base64") } }], images: [] };
  }

  if (ext === "txt" || ext === "md" || ext === "csv") {
    return { blocks: [{ type: "text", text: `NỘI DUNG FILE "${fileName}":\n${buf.toString("utf8").slice(0, 60000)}` }], images: [] };
  }

  throw new AiError(`Chưa hỗ trợ file .${ext}. Dùng: ${ACCEPT_EXT.join(", ")}.`, 400);
}

/* ===================== 2. Câu lệnh cho Claude ===================== */

function buildPrompt(categories: { id: number; path: string }[], extraNote: string) {
  return `Bạn là chuyên viên nội dung B2B của MCBROTHER (máy chế biến & đóng gói thực phẩm, dược, mỹ phẩm; hotline/Zalo 0834 551 888).
Đọc file báo giá đính kèm và viết nội dung trang sản phẩm cho website mcbrother.com.vn.

QUY TẮC BẮT BUỘC:
1. CHỈ dùng thông tin có trong file. KHÔNG bịa thông số, công suất, tính năng, chứng nhận, xuất xứ, bảo hành, khách hàng, số liệu hiệu suất. Được diễn giải lợi ích hợp lý từ thông số nhưng không thêm con số mới.
2. TUYỆT ĐỐI KHÔNG đưa giá: không đơn giá, không số tiền, không "VAT", không phí, không điều khoản thanh toán có số tiền. Cuối bài chỉ mời liên hệ để nhận báo giá.
3. Không dùng câu tuyệt đối ("tốt nhất", "lớn nhất", "số 1", "hàng đầu") nếu file không chứng minh. Câu so sánh kiểu "nhanh gấp X lần" trong file thì ghi rõ "theo nhà sản xuất".
4. KHÔNG nhắc tên/ logo nhà sản xuất, công ty khác, thông tin người ký, con dấu, số tài khoản, thông tin công ty bán trong báo giá.
5. Điều kiện giao hàng, thời gian giao, bảo hành: ghi đúng như file (VD "Giao hàng tại TP.HCM"), không thêm "toàn quốc", "lắp đặt tận nơi" nếu file không ghi.
6. Thông số mơ hồ / có vẻ sai / thiếu (VD "730&1000*1600mm", không ghi vật liệu, không ghi công suất): ghi theo cách hiểu hợp lý nhất HOẶC để trống ô, và LUÔN thêm 1 dòng giải thích vào "needsConfirm".
7. File có nhiều model → 1 sản phẩm chung, sku dạng "A / B", có bảng so sánh các model.
8. Tiếng Việt chuẩn, giọng chuyên nghiệp, thực tế, dễ hiểu, không sáo rỗng, không emoji (trừ 📞 ở câu cuối).

YÊU CẦU TỪNG TRƯỜNG (trả về JSON):
- name: tên sản phẩm viết kiểu câu (chỉ viết hoa chữ đầu), có loại máy + đặc điểm chính + model. VD "Máy dán màng seal cảm ứng liên tục LGYF-1900".
- slug: không dấu, chữ thường, nối bằng "-", theo name.
- sku: model trong file.
- short: chữ thường (KHÔNG HTML). 1–2 câu giới thiệu, xuống dòng, 4–6 dòng bắt đầu bằng "• " nêu thông số/điểm chính, dòng cuối: "Bảo hành … . Liên hệ MCBROTHER để nhận báo giá." (bỏ phần bảo hành nếu file không ghi).
- descriptionHtml: HTML sạch, chỉ dùng h2, h3, p, ul, ol, li, strong, table, tbody, tr, th, td, hr, a. KHÔNG style="", KHÔNG class, KHÔNG <img>. Mỗi bảng phải viết LIỀN TRÊN MỘT DÒNG (không xuống dòng giữa các thẻ). Bố cục:
  <h2>{tên máy} – {lợi ích chính 1 vế}</h2> + đoạn nêu vấn đề khách hay gặp khi làm thủ công + đoạn giới thiệu máy (in đậm số liệu chính)
  <hr /><h2>Điểm nổi bật của {model}</h2> + 3–6 cặp <h3>…</h3><p>…</p> lấy từ file
  (nếu nhiều model) <hr /><h2>Chọn {A} hay {B}?</h2> + bảng so sánh + 1 câu gợi ý gửi thông tin để tư vấn
  <hr /><h2>{model} phù hợp với ai?</h2><ul>…</ul> (+ 1 câu mời gửi mẫu nếu phù hợp)
  <hr /><h2>Thông số kỹ thuật</h2> + bảng đầy đủ thông số trong file (th = tên thông số, td = giá trị; nhiều model thì mỗi model 1 cột)
  <hr /><h2>Điều kiện giao hàng và bảo hành</h2><ul>… đúng như file, KHÔNG có giá …</ul>
  <hr /><h2>Cần chuẩn bị gì để được tư vấn nhanh?</h2><ul>3–5 thông tin khách nên gửi</ul>
  <p>📞 Gọi hoặc nhắn Zalo <a href="https://zalo.me/0834551888" target="_blank">0834 551 888</a> để được tư vấn và nhận báo giá {tên ngắn + model}.</p>
- power, voltage, weight, dimensions, functions, material: giá trị ngắn cho 6 ô thông số chính ("" nếu file không có). Nhiều model: ghi "X (A) / Y (B)".
- warranty: đúng 1 trong "6 tháng", "12 tháng", "18 tháng", "24 tháng"; "" nếu file không ghi bảo hành.
- attributes: 5–10 thông số quan trọng KHÁC 6 ô trên ({name, value}); có dòng "Model" đầu tiên và "Thời gian giao hàng" nếu file có.
- faqs: 6–8 câu hỏi khách B2B hay hỏi, trả lời đúng theo file ({question, answer}). Không có câu về giá.
- metaTitle: ≤ 60 ký tự, dạng "{tên ngắn} {model} | MCBROTHER".
- metaDescription: 120–160 ký tự, có model + 2–3 thông số chính, không giá.
- categoryId: id phù hợp nhất trong danh sách dưới (ưu tiên danh mục cấp cuối), null nếu không có cái nào hợp.
- needsConfirm: danh sách điểm cần người kiểm tra lại (thông số mơ hồ, thông tin file không có nhưng khách hay hỏi, câu đã viết nhẹ lại…). Mảng rỗng nếu không có.
- notes: ghi chú ngắn khác cho người đăng (VD ảnh trong file có logo/ watermark hãng khác, ảnh bao bì của thương hiệu khác…). Mảng rỗng nếu không có.

DANH MỤC (id: tên):
${categories.map((c) => `${c.id}: ${c.path}`).join("\n")}
${extraNote ? `\nGHI CHÚ THÊM CỦA NGƯỜI ĐĂNG: ${extraNote}\n` : ""}
Chỉ trả về đúng 1 đối tượng JSON với các khóa: name, slug, sku, short, descriptionHtml, power, voltage, weight, dimensions, functions, material, warranty, attributes, faqs, metaTitle, metaDescription, categoryId, needsConfirm, notes.`;
}

/* ===================== 3. Gọi Claude ===================== */

export async function draftProductFromFile(opts: {
  blocks: ClaudeBlock[];
  categories: { id: number; path: string }[];
  note?: string;
}): Promise<AiProductDraft> {
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  if (!key) throw new AiError("Tính năng này cần ANTHROPIC_API_KEY (Claude) trên Vercel.", 500);
  const model = process.env.ANTHROPIC_MODEL_WRITER?.trim() || "claude-sonnet-5-5";

  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model,
      max_tokens: 16000,
      system: "Chỉ trả về đúng 1 đối tượng JSON hợp lệ, không thêm chữ nào khác, không bọc trong ```.",
      messages: [{ role: "user", content: [...opts.blocks, { type: "text", text: buildPrompt(opts.categories, (opts.note || "").slice(0, 1000)) }] }],
    }),
  });
  const data: any = await res.json().catch(() => null);
  if (!res.ok) throw new AiError(`Claude ${res.status}: ${String(data?.error?.message || "lỗi").slice(0, 200)}`);
  const text: string = (data?.content || []).filter((c: any) => c?.type === "text").map((c: any) => c.text).join("");
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  let raw: any;
  try {
    raw = JSON.parse(a >= 0 && b > a ? text.slice(a, b + 1) : "{}");
  } catch {
    throw new AiError(data?.stop_reason === "max_tokens" ? "Bài AI viết quá dài, bị cắt giữa chừng. Thử lại." : "AI trả về dữ liệu không đọc được. Thử lại.");
  }
  return normalizeDraft(raw, opts.categories);
}

/* ===================== 4. Làm sạch + kiểm tra ===================== */

const str = (v: unknown, max = 2000) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const WARRANTIES = ["6 tháng", "12 tháng", "18 tháng", "24 tháng"];
/** số tiền kiểu 25.000.000 / 25,000,000đ / "VAT" / "triệu đồng" */
export const PRICE_RE = /\d{1,3}(?:[.,]\d{3}){2,}|\bVAT\b|\d+\s*triệu/i;

function cleanHtml(html: string) {
  return html
    .replace(/<img[^>]*>/gi, "")
    .replace(/\s(style|class)="[^"]*"/gi, "")
    .replace(/>\s+</g, "><") // bảng/khối liền 1 dòng → không bị khoảng trắng lạ khi hiển thị
    .trim();
}

function normalizeDraft(r: any, categories: { id: number }[]): AiProductDraft {
  const name = str(r?.name, 200);
  const d: AiProductDraft = {
    name,
    slug: slugify(str(r?.slug, 200) || name),
    sku: str(r?.sku, 100),
    short: str(r?.short, 1500),
    descriptionHtml: cleanHtml(str(r?.descriptionHtml, 40000)),
    power: str(r?.power, 200),
    voltage: str(r?.voltage, 200),
    weight: str(r?.weight, 200),
    dimensions: str(r?.dimensions, 200),
    functions: str(r?.functions, 300),
    material: str(r?.material, 200),
    warranty: WARRANTIES.includes(str(r?.warranty)) ? str(r?.warranty) : "",
    attributes: (Array.isArray(r?.attributes) ? r.attributes : [])
      .map((x: any) => ({ name: str(x?.name, 120), value: str(x?.value, 300) }))
      .filter((x: any) => x.name && x.value)
      .slice(0, 15),
    faqs: (Array.isArray(r?.faqs) ? r.faqs : [])
      .map((x: any) => ({ question: str(x?.question, 300), answer: str(x?.answer, 1200) }))
      .filter((x: any) => x.question && x.answer)
      .slice(0, 10),
    metaTitle: str(r?.metaTitle, 70),
    metaDescription: str(r?.metaDescription, 170),
    categoryId: categories.some((c) => c.id === Number(r?.categoryId)) ? Number(r?.categoryId) : null,
    needsConfirm: (Array.isArray(r?.needsConfirm) ? r.needsConfirm : []).map((x: any) => str(x, 400)).filter(Boolean).slice(0, 15),
    notes: (Array.isArray(r?.notes) ? r.notes : []).map((x: any) => str(x, 400)).filter(Boolean).slice(0, 10),
  };

  // Chốt chặn cuối: phát hiện giá lọt vào nội dung
  const textAll = [
    d.short,
    d.descriptionHtml.replace(/<[^>]+>/g, " "),
    d.metaDescription,
    ...d.faqs.map((f) => f.answer),
    ...d.attributes.map((a) => a.value),
  ].join("\n");
  if (PRICE_RE.test(textAll)) {
    d.needsConfirm.unshift("⚠️ Nội dung có thể còn con số giá / VAT — tìm và xoá trước khi lưu (web không công khai giá).");
  }
  if (!d.warranty) d.needsConfirm.push("File không ghi thời gian bảo hành — ô Bảo hành đang để mặc định, hãy chọn lại cho đúng.");
  return d;
}
