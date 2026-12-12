// Bài blog viết từ nhiều file báo giá (so sánh / tư vấn chọn / combo). CHỈ chạy phía server.
import { prisma } from "@/lib/prisma";
import { AiError } from "@/lib/ai-text";
import { extractFile } from "@/lib/product-from-file";
import { productFactsSelect, toBlogProduct, type BlogProduct } from "@/lib/ai-blog";
import { downloadKhoQuote, getKhoQuote } from "@/lib/web-kho";

export const MAX_QUOTES = 5;
const MAX_TOTAL_BYTES = 20 * 1024 * 1024;

const norm = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Mã máy khớp TRỌN: một mã trong SKU ("A / B") hoặc một từ trong tên. "400" không khớp "DZQ-400". */
export function codeMatches(code: string, p: { sku: string | null; name: string }) {
  const c = norm(code);
  if (c.length < 3) return false;
  return (p.sku || "").split(/[/,;]/).some((x) => norm(x) === c) || p.name.split(/[\s,()/]+/).some((w) => norm(w) === c);
}

export async function loadQuotes(ids: string[]) {
  const all = await prisma.product.findMany({ where: { published: true }, select: { id: true, ...productFactsSelect } });
  const marks = await prisma.quoteWriteUp.findMany({ where: { quoteId: { in: ids }, status: "done" } });

  const blocks: any[] = [];
  const products = new Map<string, BlogProduct>();
  const quotes: { title: string; productSlugs: string[] }[] = [];
  let total = 0;

  for (const [i, id] of ids.entries()) {
    const q = await getKhoQuote(id);
    if (!/\.(docx|pdf)$/i.test(q.fileName)) throw new AiError(`"${q.title}": chỉ đọc được file .docx hoặc .pdf`, 400);
    const buf = await downloadKhoQuote(id);
    total += buf.length;
    if (total > MAX_TOTAL_BYTES) throw new AiError("Các file báo giá cộng lại quá 20MB, hãy bớt máy.", 400);

    // trang sản phẩm tương ứng: ưu tiên bài đã viết từ chính báo giá này, sau đó khớp mã máy
    const written = marks.find((m) => m.quoteId === id)?.productId;
    let found = all.filter((p) => p.id === written);
    if (!found.length && q.machineCode) found = all.filter((p) => codeMatches(q.machineCode!, p)).slice(0, 2);
    for (const p of found) products.set(p.slug, toBlogProduct(p));
    quotes.push({ title: q.title, productSlugs: found.map((p) => p.slug) });

    blocks.push({
      type: "text",
      text: `===== BÁO GIÁ ${i + 1}: ${q.title}${q.machineCode ? ` (mã ${q.machineCode})` : ""} | trang sản phẩm: ${
        found.map((p) => `/san-pham/${p.slug}`).join(", ") || "CHƯA CÓ (không gắn link)"
      } =====`,
    });
    blocks.push(...(await extractFile(buf, q.fileName, { skipImages: true })).blocks);
  }
  return { blocks, products: [...products.values()], quotes };
}

/** Rà lần cuối: báo giá có giá tiền, AI lỡ đưa vào bài thì cảnh báo người duyệt */
export function findPrices(text: string) {
  const plain = text.replace(/<[^>]+>/g, " ");
  return [...new Set(plain.match(/\d[\d.,]*\s*(?:đồng|vnđ|vnd|triệu|tr(?![\p{L}])|đ(?![\p{L}])|\$|usd)/giu) || [])].slice(0, 5);
}
