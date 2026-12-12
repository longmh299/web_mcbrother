// Phần "đi kèm" câu trả lời của bot (dùng được cả ở server lẫn trình duyệt).

/** Tách dòng [[GY: a | b | c]] (nút trả lời nhanh) ra khỏi chữ khách đọc. */
export function splitReply(raw: string) {
  const m = raw.match(/\[\[\s*GY\s*:([\s\S]*?)\]\]/i);
  const suggestions = m
    ? [...new Set(m[1].split("|").map((s) => s.trim()).filter((s) => s && s.length <= 60))].slice(0, 3)
    : [];
  // bỏ cả đánh dấu bị cắt dở ở cuối
  const text = raw.replace(/\[\[\s*GY\s*:[\s\S]*?(\]\]|$)/gi, "").trimEnd();
  return { text, suggestions };
}

/** Các máy được gắn link trong câu trả lời, để hiện thẻ có hình. */
export function productSlugs(text: string, limit = 3) {
  const found = [...text.matchAll(/\]\(\/san-pham\/([a-z0-9-]+)\)/gi)].map((m) => m[1]);
  return [...new Set(found)].slice(0, limit);
}
