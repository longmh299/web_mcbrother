// app/admin/chat/page.tsx — xem mọi cuộc chat với bot + những câu bot bí
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import type { LogMsg } from "@/lib/chat-log";
import { deleteChat, markChatHandled } from "./actions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAGE_SIZE = 25;
const time = (d: Date | string) => new Date(d).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default async function ChatLogPage({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string }> }) {
  const sp = await searchParams;
  const tab = sp.tab === "bi" ? "bi" : "all";
  const where = tab === "bi" ? { unanswered: { isEmpty: false } } : {};
  const page = Math.max(1, Number(sp.page) || 1);

  let rows: Awaited<ReturnType<typeof prisma.chatSession.findMany>> = [];
  let total = 0;
  let stuck = 0;
  let error = false;
  try {
    [rows, total, stuck] = await Promise.all([
      prisma.chatSession.findMany({ where, orderBy: { updatedAt: "desc" }, skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
      prisma.chatSession.count({ where }),
      prisma.chatSession.count({ where: { unanswered: { isEmpty: false } } }),
    ]);
  } catch (e) {
    console.error("[admin/chat]", e);
    error = true;
  }
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/admin/chat?tab=${tab}&page=${p}`;
  const tabCls = (on: boolean) => `rounded-lg px-3 py-2 text-sm font-medium ${on ? "bg-blue-600 text-white" : "border border-slate-200 bg-white text-slate-600"}`;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">Chat với bot</h1>
        <p className="mt-1 text-sm text-slate-500">Mọi cuộc trò chuyện trên web. “Bot bí” là câu bot thiếu máy hoặc thiếu thông số để trả lời.</p>
      </div>
      {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">Chưa đọc được dữ liệu. Kiểm tra bảng ChatSession đã tạo trong database chưa.</p>}

      <div className="flex gap-2">
        <Link href="/admin/chat" className={tabCls(tab === "all")}>Tất cả</Link>
        <Link href="/admin/chat?tab=bi" className={tabCls(tab === "bi")}>Bot bí ({stuck})</Link>
      </div>

      <ul className="space-y-3">
        {!rows.length && !error && <li className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">Chưa có cuộc chat nào.</li>}
        {rows.map((s) => {
          const msgs = (s.messages as LogMsg[]) || [];
          const first = msgs.find((m) => m.r === "user")?.c || "";
          return (
            <li key={s.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <details>
                <summary className="cursor-pointer">
                  <span className="font-medium text-slate-900">{first.slice(0, 120) || "(trống)"}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    {time(s.updatedAt)} · {msgs.length} tin{s.phone ? ` · SĐT ${s.phone}` : ""}
                    {s.page ? ` · ${s.page}` : ""}
                  </span>
                </summary>
                <div className="mt-3 space-y-2">
                  {msgs.map((m, i) => (
                    <p key={i} className={`whitespace-pre-wrap rounded-lg px-3 py-2 text-sm ${m.r === "user" ? "bg-blue-50" : "bg-slate-50"}`}>
                      <b>{m.r === "user" ? "Khách" : "Bot"}:</b> {m.c}
                    </p>
                  ))}
                </div>
              </details>
              {s.unanswered.length > 0 && (
                <ul className="mt-2 list-disc rounded-lg bg-amber-50 py-2 pl-7 pr-3 text-sm text-amber-900">
                  {s.unanswered.map((u, i) => (
                    <li key={i}>{u}</li>
                  ))}
                </ul>
              )}
              <div className="mt-2 flex gap-4 text-sm">
                {s.unanswered.length > 0 && (
                  <form action={markChatHandled}>
                    <input type="hidden" name="id" value={s.id} />
                    <button className="text-blue-700 underline">Đã xử lý</button>
                  </form>
                )}
                <form action={deleteChat}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="text-red-600 underline">Xoá</button>
                </form>
              </div>
            </li>
          );
        })}
      </ul>

      {pages > 1 && (
        <div className="flex justify-center gap-4 text-sm">
          {page > 1 && <Link href={href(page - 1)}>← Trước</Link>}
          <span className="text-slate-500">Trang {page}/{pages}</span>
          {page < pages && <Link href={href(page + 1)}>Sau →</Link>}
        </div>
      )}
    </div>
  );
}
