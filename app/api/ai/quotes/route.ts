// Danh sách báo giá trong web kho, cho ô "Thêm báo giá" của AI viết bài. CHỈ admin.
import { NextResponse } from "next/server";
import { denyIfNotAdmin } from "@/lib/auth";
import { listKhoQuotes } from "@/lib/web-kho";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function GET() {
  const denied = await denyIfNotAdmin();
  if (denied) return denied;
  try {
    const items = (await listKhoQuotes()).map(({ id, title, machineCode, fileName }) => ({ id, title, machineCode, fileName }));
    const res = NextResponse.json({ ok: true, items });
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch (e: any) {
    console.error("[ai/quotes]", e?.message || e);
    return NextResponse.json({ ok: false, error: e?.message || "Không tải được danh sách báo giá" }, { status: e?.status || 500 });
  }
}
