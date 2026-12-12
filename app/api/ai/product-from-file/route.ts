// app/api/ai/product-from-file/route.ts
// Admin upload file báo giá (lên Cloudinary trước) → route này tải file về, trích nội dung,
// nhờ Claude viết sẵn nội dung sản phẩm, trả JSON để điền form. KHÔNG lưu DB.
import { NextResponse } from "next/server";
import { denyIfNotAdmin } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { prisma } from "@/lib/prisma";
import { AiError } from "@/lib/ai-text";
import { draftProductFromFile, extractFile } from "@/lib/product-from-file";
import { downloadKhoQuote, getKhoQuote } from "@/lib/web-kho";

export const runtime = "nodejs";
// Claude Sonnet viết cả bài có thể mất 1–2 phút
export const maxDuration = 300;

const MAX_BYTES = 30 * 1024 * 1024;

export async function POST(req: Request) {
  const denied = await denyIfNotAdmin();
  if (denied) return denied;

  if (!rateLimit("ai-product-from-file", 15, 10 * 60 * 1000)) {
    return NextResponse.json({ ok: false, error: "Gọi AI quá nhiều lần, thử lại sau ít phút." }, { status: 429 });
  }

  const body = await req.json().catch(() => ({} as any));
  const fileUrl = String(body?.fileUrl || "");
  let fileName = String(body?.fileName || "file").slice(0, 200);
  const note = String(body?.note || "");
  const quoteId = String(body?.quoteId || "");

  // File chọn tay: chỉ nhận file nằm trên Cloudinary của web (chặn tải URL tuỳ ý)
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  let u: URL | null = null;
  if (!quoteId) {
    try {
      u = new URL(fileUrl);
    } catch {
      return NextResponse.json({ ok: false, error: "Thiếu file" }, { status: 400 });
    }
    if (u.protocol !== "https:" || u.hostname !== "res.cloudinary.com" || !u.pathname.startsWith(`/${cloud}/`)) {
      return NextResponse.json({ ok: false, error: "File không hợp lệ" }, { status: 400 });
    }
  }

  try {
    let buf: Buffer;
    if (u) {
      const fr = await fetch(u);
      if (!fr.ok) throw new AiError("Không tải được file vừa upload", 502);
      buf = Buffer.from(await fr.arrayBuffer());
    } else {
      fileName = (await getKhoQuote(quoteId)).fileName;
      buf = await downloadKhoQuote(quoteId);
    }
    if (buf.length > MAX_BYTES) throw new AiError("File lớn quá 30MB", 400);

    const [extracted, cats] = await Promise.all([
      extractFile(buf, fileName),
      prisma.category.findMany({ select: { id: true, name: true, parentId: true }, orderBy: [{ order: "asc" }, { name: "asc" }] }),
    ]);

    type Cat = { id: number; name: string; parentId: number | null };
    const catList = cats as Cat[];
    const byId = new Map<number, Cat>(catList.map((c) => [c.id, c]));
    const path = (id: number) => {
      const parts: string[] = [];
      let c = byId.get(id);
      while (c && parts.length < 4) {
        parts.unshift(c.name);
        c = c.parentId ? byId.get(c.parentId) : undefined;
      }
      return parts.join(" > ");
    };

    const draft = await draftProductFromFile({
      blocks: extracted.blocks,
      categories: catList.map((c) => ({ id: c.id, path: path(c.id) })),
      note,
    });

    // Cảnh báo trùng: cùng mã SKU hoặc cùng slug với sản phẩm đã có
    const firstSku = draft.sku.split("/")[0].trim();
    const dup = await prisma.product.findFirst({
      where: {
        OR: [
          ...(firstSku ? [{ sku: { contains: firstSku, mode: "insensitive" as const } }] : []),
          ...(draft.slug ? [{ slug: draft.slug }] : []),
        ],
      },
      select: { id: true, name: true, slug: true },
    });

    return NextResponse.json({ ok: true, draft, images: extracted.images, duplicate: dup });
  } catch (e: any) {
    const status = e instanceof AiError ? e.status : 500;
    console.error("[ai/product-from-file]", e?.message || e);
    return NextResponse.json({ ok: false, error: e?.message || "Lỗi xử lý file" }, { status });
  }
}
