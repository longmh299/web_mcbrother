"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Card = { slug: string; name: string; image: string | null };

export default function ChatProductCards({
  slugs,
  onQuote,
  onLoaded,
}: {
  slugs: string[];
  onQuote: (name: string) => void;
  onLoaded: () => void;
}) {
  const [cards, setCards] = useState<Card[]>([]);
  const key = slugs.join(",");

  useEffect(() => {
    let off = false;
    fetch(`/api/chat/cards?slugs=${encodeURIComponent(key)}`)
      .then((r) => r.json())
      .then((j) => !off && setCards(j.items || []))
      .catch(() => {});
    return () => {
      off = true;
    };
  }, [key]);

  useEffect(() => {
    if (cards.length) onLoaded();
  }, [cards, onLoaded]);

  if (!cards.length) return null;
  return (
    <div className="mt-2 w-[85%] space-y-2">
      {cards.map((c) => (
        <div key={c.slug} className="flex items-center gap-3 rounded-xl border border-[var(--color-line)] bg-white p-2">
          {c.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.image} alt={c.name} className="h-16 w-16 shrink-0 rounded-lg bg-white object-contain" />
          ) : (
            <div className="h-16 w-16 shrink-0 rounded-lg bg-slate-100" />
          )}
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-[13px] font-medium leading-snug text-[var(--color-ink)]">{c.name}</div>
            <div className="mt-1.5 flex gap-3 text-[12.5px]">
              <Link href={`/san-pham/${c.slug}`} className="text-[var(--color-brass)] underline">
                Xem chi tiết
              </Link>
              <button type="button" onClick={() => onQuote(c.name)} className="font-medium text-[var(--color-brass)] underline">
                Hỏi báo giá
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
