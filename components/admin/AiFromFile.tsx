"use client";

// Ô "Tạo nội dung từ file báo giá" trong form sản phẩm.
// File → upload thẳng lên Cloudinary (không qua server, không giới hạn 4.5MB)
// → /api/ai/product-from-file (Claude đọc & viết) → điền sẵn form. Admin đọc lại rồi mới Lưu.

import { useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, FileUp, ImagePlus, Loader2, Sparkles, X } from "lucide-react";
import type { AiProductDraft } from "@/lib/product-from-file";

const ACCEPT = ".docx,.pdf,.xlsx,.txt,.md,.csv,.jpg,.jpeg,.png,.webp";

export type AiFromFileResult = {
  draft: AiProductDraft;
  images: { url: string; alt: string }[];
  duplicate: { id: number; name: string; slug: string } | null;
};

async function uploadRaw(file: File): Promise<string> {
  const sign = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind: "raw" }),
  }).then((r) => r.json());
  if (!sign?.ok) throw new Error(sign?.error || "Không lấy được chữ ký upload");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("api_key", sign.apiKey);
  fd.append("signature", sign.signature);
  Object.entries(sign.params as Record<string, string | number>).forEach(([k, v]) => fd.append(k, String(v)));
  const up = await fetch(`https://api.cloudinary.com/v1_1/${sign.cloudName}/raw/upload`, { method: "POST", body: fd }).then((r) => r.json());
  if (!up?.secure_url) throw new Error(up?.error?.message || "Upload file thất bại");
  return up.secure_url as string;
}

export default function AiFromFile({
  onApply,
  onSetCover,
  onAddGallery,
  isNew,
  quote,
}: {
  onApply: (r: AiFromFileResult) => void;
  onSetCover: (url: string) => void;
  onAddGallery: (url: string) => void;
  isNew: boolean;
  /** báo giá chọn sẵn từ web kho */
  quote?: { id: string; title: string; fileName: string } | null;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [note, setNote] = useState("");
  const [step, setStep] = useState<"idle" | "upload" | "ai">("idle");
  const [error, setError] = useState("");
  const [result, setResult] = useState<AiFromFileResult | null>(null);
  const [usedImg, setUsedImg] = useState<Record<string, "cover" | "gallery">>({});

  async function run() {
    if (!file && !quote) return;
    if (!isNew && !confirm("AI sẽ GHI ĐÈ nội dung đang có trong form (chưa lưu cho tới khi bạn bấm Lưu). Tiếp tục?")) return;
    setError("");
    setResult(null);
    setUsedImg({});
    try {
      // file chọn tay được ưu tiên; không có thì dùng báo giá từ web kho
      let source: { fileUrl: string; fileName: string } | { quoteId: string };
      if (file) {
        setStep("upload");
        source = { fileUrl: await uploadRaw(file), fileName: file.name };
      } else source = { quoteId: quote!.id };
      setStep("ai");
      const res = await fetch("/api/ai/product-from-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...source, note }),
      });
      const j = await res.json().catch(() => null);
      if (!j?.ok) throw new Error(j?.error || `Lỗi ${res.status}`);
      const r: AiFromFileResult = { draft: j.draft, images: j.images || [], duplicate: j.duplicate || null };
      setResult(r);
      onApply(r);
    } catch (e: any) {
      setError(e?.message || "Có lỗi xảy ra");
    } finally {
      setStep("idle");
    }
  }

  const busy = step !== "idle";

  return (
    <div className="rounded-2xl border border-violet-200 bg-violet-50/60 p-5">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 shrink-0 text-violet-600" size={20} />
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-semibold text-slate-900">Tạo nội dung từ file báo giá (AI)</h2>
          <p className="mt-1 text-[13px] leading-relaxed text-slate-600">
            Chọn file báo giá (.docx, .pdf, .xlsx, ảnh…). AI đọc file và điền sẵn tên, mô tả, nội dung chi tiết, thông số, FAQ, SEO.
            Không đưa giá lên web. <b>Chưa lưu gì</b> — bạn đọc lại, chọn ảnh rồi mới bấm Tạo/Lưu.
          </p>

          {quote && !file && (
            <p className="mt-3 rounded-lg border border-violet-200 bg-white p-3 text-sm text-slate-700">
              Báo giá từ web kho: <b>{quote.title}</b> ({quote.fileName}). Bấm nút bên dưới để AI đọc và viết.
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <input
              ref={fileRef}
              type="file"
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                setFile(e.target.files?.[0] || null);
                setError("");
              }}
            />
            <button
              type="button"
              disabled={busy}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400 disabled:opacity-50"
            >
              <FileUp size={16} /> {file ? "Đổi file" : "Chọn file"}
            </button>
            {file && <span className="max-w-[260px] truncate text-sm text-slate-700">{file.name}</span>}
          </div>

          {(file || quote) && (
            <div className="mt-3 space-y-3">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={busy}
                placeholder="Ghi chú thêm cho AI (không bắt buộc), VD: máy dùng cho xưởng bánh, nhấn mạnh dễ vệ sinh…"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-500"
              />
              <button
                type="button"
                disabled={busy}
                onClick={run}
                className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {step === "upload" ? "Đang tải file lên…" : step === "ai" ? "AI đang đọc & viết (khoảng 1–2 phút)…" : "Đọc file & viết nội dung"}
              </button>
            </div>
          )}

          {error && (
            <p className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              <X size={16} className="mt-0.5 shrink-0" /> {error}
            </p>
          )}

          {result && (
            <div className="mt-4 space-y-3">
              <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
                <CheckCircle2 size={16} /> Đã điền sẵn form — kéo xuống đọc lại từng phần.
              </p>

              {result.duplicate && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                  <b>Có thể đã có sản phẩm này:</b>{" "}
                  <a className="underline" href={`/admin/products/${result.duplicate.id}/edit`} target="_blank" rel="noreferrer">
                    {result.duplicate.name}
                  </a>
                  . Kiểm tra trước khi tạo để tránh trùng.
                </div>
              )}

              {(result.draft.needsConfirm.length > 0 || result.draft.notes.length > 0) && (
                <div className="rounded-lg border border-amber-200 bg-white p-3 text-sm text-slate-700">
                  <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-amber-800">
                    <AlertTriangle size={15} /> Cần kiểm tra lại
                  </p>
                  <ul className="list-disc space-y-1 pl-5">
                    {[...result.draft.needsConfirm, ...result.draft.notes].map((x, i) => (
                      <li key={i}>{x}</li>
                    ))}
                  </ul>
                </div>
              )}

              {result.images.length > 0 && (
                <div className="rounded-lg border border-slate-200 bg-white p-3">
                  <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-slate-800">
                    <ImagePlus size={15} /> Ảnh lấy từ file — chọn ảnh dùng (kiểm tra logo / watermark / con dấu trước khi dùng)
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {result.images.map((im) => (
                      <div key={im.url} className="overflow-hidden rounded-lg border border-slate-200">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={im.url} alt="" className="aspect-square w-full bg-slate-50 object-contain" />
                        <div className="flex flex-col gap-1 p-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onSetCover(im.url);
                              setUsedImg((m) => ({ ...m, [im.url]: "cover" }));
                            }}
                            className="rounded bg-slate-900 px-2 py-1 text-[12px] font-medium text-white hover:bg-black"
                          >
                            {usedImg[im.url] === "cover" ? "✓ Ảnh đại diện" : "Làm ảnh đại diện"}
                          </button>
                          <button
                            type="button"
                            disabled={usedImg[im.url] === "gallery"}
                            onClick={() => {
                              onAddGallery(im.url);
                              setUsedImg((m) => ({ ...m, [im.url]: "gallery" }));
                            }}
                            className="rounded border border-slate-300 px-2 py-1 text-[12px] text-slate-700 hover:border-slate-500 disabled:opacity-60"
                          >
                            {usedImg[im.url] === "gallery" ? "✓ Đã thêm thư viện" : "Thêm vào thư viện"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
