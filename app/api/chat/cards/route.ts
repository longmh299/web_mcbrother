// Tên + hình của vài máy để khung chat hiện thẻ. Chỉ trả thông tin đã công khai, không có giá.
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function cldThumb(url: string | null, w = 600, h = 600) {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes("res.cloudinary.com") && u.pathname.includes("/upload/")) {
      return url.replace("/upload/", `/upload/c_fit,f_auto,q_auto,dpr_auto,w_${w},h_${h}/`);
    }
  } catch {}
  return url;
}

export async function GET(req: Request) {
  const slugs = (new URL(req.url).searchParams.get("slugs") || "")
    .split(",")
    .filter((s) => /^[a-z0-9-]{1,200}$/i.test(s))
    .slice(0, 3);
  if (!slugs.length) return NextResponse.json({ items: [] });
  try {
    const rows = await prisma.product.findMany({
      where: { slug: { in: slugs }, published: true },
      select: { slug: true, name: true, coverImage: true },
    });
    const items = slugs.flatMap((slug) => {
      const p = rows.find((r) => r.slug === slug);
      return p ? [{ slug, name: p.name, image: p.coverImage ? cldThumb(p.coverImage, 160, 160) ?? p.coverImage : null }] : [];
    });
    return NextResponse.json({ items }, { headers: { "cache-control": "public, max-age=300" } });
  } catch (e) {
    console.error("CHAT_CARDS_ERROR", e);
    return NextResponse.json({ items: [] });
  }
}
