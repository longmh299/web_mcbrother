// app/admin/bao-gia/page.tsx — báo giá trong web kho đang chờ viết bài
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { listKhoQuotes, type KhoQuote } from "@/lib/web-kho";
import { setQuoteSkip } from "./actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TABS = [
  { key: "cho", label: "Chờ viết" },
  { key: "xong", label: "Đã viết" },
  { key: "boqua", label: "Bỏ qua" },
] as const;

const PAGE_SIZE = 30;
const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();

export default async function QuoteQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const tab = TABS.some((t) => t.key === sp.tab) ? sp.tab! : "cho";
  const q = (sp.q || "").trim();

  let quotes: KhoQuote[] = [];
  let marks: { quoteId: string; status: string; productId: number | null; quoteUpdatedAt: Date }[] = [];
  let alive = new Set<number>();
  let error = "";
  try {
    [quotes, marks] = await Promise.all([listKhoQuotes(), prisma.quoteWriteUp.findMany()]);
    const ids = marks.flatMap((m) => (m.productId ? [m.productId] : []));
    alive = new Set((await prisma.product.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((p) => p.id));
  } catch (e: any) {
    console.error("[admin/bao-gia]", e?.message || e);
    error = e?.status ? e.message : "Chưa đọc được dữ liệu. Kiểm tra bảng QuoteWriteUp đã tạo trong database chưa.";
  }

  const byId = new Map(marks.map((m) => [m.quoteId, m]));
  const rows = quotes.map((x) => {
    const m = byId.get(x.id);
    const gone = m?.status === "done" && (!m.productId || !alive.has(m.productId)); // bài đã bị xoá
    const changed = m?.status === "done" && !gone && new Date(x.updatedAt) > m.quoteUpdatedAt;
    const state = !m || gone || changed ? "cho" : m.status === "skip" ? "boqua" : "xong";
    return { ...x, state, changed, productId: m?.productId ?? null };
  });
  const found = rows.filter((x) => !q || norm(`${x.title} ${x.machineCode || ""} ${x.fileName}`).includes(norm(q)));
  const list = found.filter((x) => x.state === tab);
  const pages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number(sp.page) || 1));
  const href = (t: string, p = 1) => `/admin/bao-gia?tab=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}${p > 1 ? `&page=${p}` : ""}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Báo giá chờ viết bài</h1>
        <p className="mt-1 text-sm text-slate-500">Lấy từ Kho báo giá bên web kho. Có báo giá mới thì tải lại trang là thấy.</p>
      </div>

      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={href(t.key)}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${tab === t.key ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`}
          >
            {t.label} ({found.filter((x) => x.state === t.key).length})
          </Link>
        ))}
        <form className="ml-auto" action="/admin/bao-gia">
          <input type="hidden" name="tab" value={tab} />
          <input name="q" defaultValue={q} placeholder="Tìm tên máy, mã máy…" className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm" />
        </form>
      </div>

      <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
        {!list.length && !error && <li className="p-6 text-center text-sm text-slate-500">Không có báo giá nào.</li>}
        {list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map((x) => {
          const oldWord = /\.doc$/i.test(x.fileName);
          return (
            <li key={x.id} className="flex flex-wrap items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-slate-900">
                  {x.title}
                  {x.machineCode && <span className="ml-2 text-sm font-normal text-slate-500">{x.machineCode}</span>}
                  {x.changed && <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800">Báo giá đã đổi</span>}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {x.fileName} · {new Date(x.createdAt).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}
                  {oldWord && " · file .doc, lưu lại thành .docx để AI đọc được"}
                </p>
              </div>

              {x.productId && alive.has(x.productId) && (
                <Link href={`/admin/products/${x.productId}/edit`} className="text-sm text-blue-700 underline">
                  Mở bài
                </Link>
              )}
              {tab === "cho" && !x.changed && !oldWord && (
                <Link href={`/admin/products/new?baogia=${x.id}`} className="rounded-lg bg-violet-600 px-3 py-2 text-sm font-semibold text-white">
                  Viết bài
                </Link>
              )}
              {tab !== "xong" && (
                <form action={setQuoteSkip}>
                  <input type="hidden" name="quoteId" value={x.id} />
                  <input type="hidden" name="updatedAt" value={x.updatedAt} />
                  <input type="hidden" name="skip" value={tab === "cho" ? "1" : "0"} />
                  <button className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600">{tab === "cho" ? "Bỏ qua" : "Đưa lại"}</button>
                </form>
              )}
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <div className="flex items-center justify-center gap-4 text-sm">
          {page > 1 && <Link href={href(tab, page - 1)}>← Trước</Link>}
          <span className="text-slate-500">
            Trang {page}/{pages}
          </span>
          {page < pages && <Link href={href(tab, page + 1)}>Sau →</Link>}
        </div>
      )}
    </div>
  );
}
