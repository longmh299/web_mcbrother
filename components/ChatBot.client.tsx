// components/ChatBot.client.tsx
// Khung chat "Trợ lý tư vấn AI" nổi ở góc phải (trên nút Zalo / Gọi).
// Gọi /api/chat, chữ hiện dần. Lịch sử giữ trong sessionStorage (đóng tab là mất).
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { SITE } from "@/lib/site";
import { trackLead } from "@/lib/track";
import { productSlugs, splitReply } from "@/lib/chat-extras";
import ChatProductCards from "@/components/ChatProductCards";

type Msg = { role: "user" | "assistant"; content: string };

const STORE = "mcb-chat-v1";
const newId = () => (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : "");
const GREETING: Msg = {
  role: "assistant",
  content:
    "Chào anh/chị 👋 Em là trợ lý tư vấn của MCBROTHER. Anh/chị đang cần máy để xử lý nguyên liệu gì, hoặc muốn tìm hiểu máy nào ạ?",
};

/* ---------- hiển thị chữ: link [a](/b), **đậm**, gạch đầu dòng ---------- */
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s)]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[1] && m[2]) {
      const href = m[2];
      if (href.startsWith("/")) {
        out.push(
          <Link key={k} href={href} className="font-medium text-[var(--color-brass)] underline underline-offset-2">
            {m[1]}
          </Link>
        );
      } else if (/^https?:\/\//.test(href)) {
        out.push(
          <a key={k} href={href} target="_blank" rel="noopener nofollow" className="font-medium text-[var(--color-brass)] underline underline-offset-2">
            {m[1]}
          </a>
        );
      } else out.push(m[1]);
    } else if (m[3]) {
      out.push(<strong key={k}>{m[3]}</strong>);
    } else if (m[4]) {
      out.push(
        <a key={k} href={m[4]} target="_blank" rel="noopener nofollow" className="break-all text-[var(--color-brass)] underline">
          {m[4]}
        </a>
      );
    }
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Rich({ text }: { text: string }) {
  const lines = text.replace(/^#+\s*/gm, "").split("\n");
  return (
    <>
      {lines.map((ln, idx) => {
        const b = ln.match(/^\s*[-*•]\s+(.*)$/);
        if (b)
          return (
            <div key={idx} className="flex gap-1.5 pl-1">
              <span aria-hidden>•</span>
              <span>{inline(b[1], `l${idx}`)}</span>
            </div>
          );
        if (!ln.trim()) return <div key={idx} className="h-2" />;
        return <Fragment key={idx}><div>{inline(ln, `l${idx}`)}</div></Fragment>;
      })}
    </>
  );
}

const BotIcon = ({ className = "" }: { className?: string }) => (
  <svg className={className} width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {/* Biểu tượng AI: ngôi sao lớn + 2 ngôi sao nhỏ */}
    <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z" />
    <path d="M19 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" strokeWidth="1.5" />
    <path d="M5 2.5l.6 1.4 1.4.6-1.4.6L5 6.5l-.6-1.4L3 4.5l1.4-.6z" strokeWidth="1.5" />
  </svg>
);

export default function ChatBot() {
  const pathname = usePathname() || "/";
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([GREETING]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [leadId, setLeadId] = useState<string | null>(null);
  const sessionRef = useRef("");
  const [teaser, setTeaser] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const onProduct = pathname.startsWith("/san-pham/");

  // khôi phục cuộc trò chuyện trong phiên
  useEffect(() => {
    try {
      const s = JSON.parse(sessionStorage.getItem(STORE) || "null");
      if (Array.isArray(s?.msgs) && s.msgs.length) setMsgs(s.msgs);
      if (typeof s?.leadId === "string") setLeadId(s.leadId);
      if (s?.open) setOpen(true);
      if (typeof s?.sessionId === "string") sessionRef.current = s.sessionId;
    } catch {}
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify({ msgs: msgs.slice(-40), leadId, open, sessionId: sessionRef.current }));
    } catch {}
  }, [msgs, leadId, open]);

  // lời mời nhỏ sau 20 giây (1 lần mỗi phiên)
  useEffect(() => {
    let seen = false;
    try {
      seen = !!sessionStorage.getItem("mcb-chat-teased");
    } catch {}
    if (seen) return;
    const t = setTimeout(() => {
      setTeaser(true);
      try {
        sessionStorage.setItem("mcb-chat-teased", "1");
      } catch {}
    }, 20000);
    return () => clearTimeout(t);
  }, []);

  const scrollDown = useCallback(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, []);

  // tự cuộn xuống tin mới
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [msgs, open]);

  useEffect(() => {
    if (open) {
      setTeaser(false);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // Esc để đóng
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open]);

  async function send(text: string) {
    const content = text.trim().slice(0, 1500);
    if (!content || busy) return;
    const next: Msg[] = [...msgs, { role: "user", content }];
    setMsgs([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);

    const ctrl = new AbortController();
    abortRef.current = ctrl;
    let got = "";
    if (!sessionRef.current) sessionRef.current = newId();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, page: pathname, leadId, sessionId: sessionRef.current }),
        signal: ctrl.signal,
      });

      const newLead = res.headers.get("x-lead-id");
      if (newLead && !leadId) {
        setLeadId(newLead);
        trackLead("chatbot", "Để lại SĐT trong chat");
      }

      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        got = j?.error || `Xin lỗi, em đang gặp sự cố. Anh/chị gọi ${SITE.phoneDisplay} giúp em nhé.`;
      } else {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          got += dec.decode(value, { stream: true });
          const g = got;
          setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: g }]);
        }
      }
    } catch (e: any) {
      if (e?.name !== "AbortError") got = `Mạng đang chập chờn, anh/chị thử lại hoặc gọi ${SITE.phoneDisplay} giúp em nhé.`;
    } finally {
      if (!got.trim()) got = `Anh/chị gọi ${SITE.phoneDisplay} hoặc nhắn Zalo để được tư vấn ngay nhé.`;
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: got }]);
      setBusy(false);
      abortRef.current = null;
    }
  }

  function reset() {
    abortRef.current?.abort();
    sessionRef.current = "";
    setMsgs([GREETING]);
    setLeadId(null);
    setBusy(false);
  }

  const chips = [
    onProduct ? "Máy này có hợp với nhu cầu của em không?" : "Em cần tư vấn chọn máy",
    "Em muốn nhận báo giá",
    "Có video máy chạy thực tế không?",
    "Chính sách bảo hành thế nào?",
  ];
  const showChips = msgs.length <= 1 && !busy;

  return (
    <>
      {/* ===== Nút mở chat ===== */}
      {!open && (
        <div className="fixed right-4 z-[60] bottom-[calc(148px+env(safe-area-inset-bottom))] md:right-6 md:bottom-[84px]">
          {teaser && (
            <div className="absolute bottom-[64px] right-0 w-60 rounded-2xl border border-[var(--color-line)] bg-white p-3 pr-7 text-[13.5px] leading-snug text-[var(--color-ink)] shadow-[0_10px_30px_rgba(0,0,0,0.15)]">
              Cần chọn máy cho xưởng? Hỏi em – trả lời ngay 24/7 ạ.
              <button
                type="button"
                onClick={() => setTeaser(false)}
                aria-label="Ẩn lời mời"
                className="absolute right-1.5 top-1.5 h-6 w-6 rounded-full text-slate-400 hover:bg-slate-100"
              >
                ×
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-label="Mở trợ lý tư vấn"
            className="flex h-[52px] items-center gap-2.5 rounded-full bg-[var(--color-ink)] px-[14px] text-white shadow-[0_2px_6px_rgba(0,0,0,0.08),0_10px_24px_rgba(0,0,0,0.12)] transition hover:-translate-y-0.5 hover:bg-[var(--color-primary-dark)] md:px-5"
          >
            <BotIcon className="text-[var(--color-accent)]" />
            <span className="hidden text-[15px] font-medium md:inline">Hỏi trợ lý tư vấn</span>
          </button>
        </div>
      )}

      {/* ===== Khung chat ===== */}
      {open && (
        <div
          role="dialog"
          aria-label="Trợ lý tư vấn MCBROTHER"
          className="fixed inset-x-0 bottom-0 z-[70] flex h-[88dvh] flex-col overflow-hidden rounded-t-2xl border border-[var(--color-line)] bg-white shadow-[0_20px_60px_rgba(0,0,0,0.25)] md:inset-x-auto md:bottom-6 md:right-6 md:h-[600px] md:max-h-[calc(100vh-48px)] md:w-[390px] md:rounded-2xl"
        >
          {/* đầu khung */}
          <div className="flex items-center gap-3 bg-[var(--color-primary)] px-4 py-3 text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
              <BotIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[15px] font-semibold">Trợ lý tư vấn MCBROTHER</div>
              <div className="flex items-center gap-1.5 text-[12px] text-white/80">
                <span className="h-2 w-2 rounded-full bg-[#3DDC84]" /> Tư vấn chọn máy · trả lời ngay
              </div>
            </div>
            <button type="button" onClick={reset} title="Cuộc trò chuyện mới" className="rounded-full px-2 py-1 text-[12px] text-white/85 hover:bg-white/15">
              Làm mới
            </button>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng" className="flex h-8 w-8 items-center justify-center rounded-full text-xl hover:bg-white/15">
              ×
            </button>
          </div>

          {/* tin nhắn */}
          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-[#F6F4EF] px-3 py-4">
            {msgs.map((m, i) => {
              const reply = m.role === "assistant" ? splitReply(m.content) : null;
              const text = reply ? reply.text : m.content;
              const done = !(busy && i === msgs.length - 1);
              const slugs = reply && done ? productSlugs(reply.text) : [];
              return (
              <div key={i} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-relaxed ${
                    m.role === "user"
                      ? "rounded-br-md bg-[var(--color-primary)] text-white"
                      : "rounded-bl-md border border-[var(--color-line)] bg-white text-[var(--color-ink)]"
                  }`}
                >
                  {text ? (
                    m.role === "user" ? <div className="whitespace-pre-wrap">{text}</div> : <Rich text={text} />
                  ) : (
                    <span className="inline-flex gap-1 py-1" aria-label="Đang trả lời">
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.3s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.15s]" />
                      <span className="h-2 w-2 animate-bounce rounded-full bg-slate-400" />
                    </span>
                  )}
                </div>
                {slugs.length > 0 && (
                  <ChatProductCards slugs={slugs} onQuote={(name) => send(`Em muốn nhận báo giá ${name}`)} onLoaded={scrollDown} />
                )}
                {/* nút trả lời nhanh: chỉ dưới câu mới nhất */}
                {reply && done && i === msgs.length - 1 && reply.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {reply.suggestions.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => send(c)}
                        className="rounded-full border border-[var(--color-primary)]/40 bg-white px-3 py-1.5 text-[13px] text-[var(--color-brass)] hover:bg-[var(--color-primary)] hover:text-white"
                      >
                        {c}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              );
            })}

            {showChips && (
              <div className="flex flex-wrap gap-2 pt-1">
                {chips.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => send(c)}
                    className="rounded-full border border-[var(--color-primary)]/40 bg-white px-3 py-1.5 text-[13px] text-[var(--color-brass)] hover:bg-[var(--color-primary)] hover:text-white"
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ô nhập */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="border-t border-[var(--color-line)] bg-white p-2.5 pb-[calc(10px+env(safe-area-inset-bottom))]"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                maxLength={1500}
                placeholder="Nhập câu hỏi hoặc để lại SĐT để được gọi lại…"
                className="max-h-28 min-h-[44px] flex-1 resize-none rounded-xl border border-[var(--color-line)] px-3 py-2.5 text-[15px] outline-none focus:border-[var(--color-primary)]"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                aria-label="Gửi"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--color-primary)] text-white disabled:opacity-40"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M22 2 11 13M22 2l-7 20-4-9-9-4 20-7z" />
                </svg>
              </button>
            </div>
            <p className="mt-1.5 px-1 text-[11px] leading-snug text-slate-500">
              Trợ lý AI có thể nhầm — giá & thông số được kỹ thuật xác nhận. Cần gấp:{" "}
              <a href={`tel:${SITE.phone}`} className="font-medium text-[var(--color-brass)]">
                {SITE.phoneDisplay}
              </a>
            </p>
          </form>
        </div>
      )}
    </>
  );
}
