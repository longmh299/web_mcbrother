// lib/intl.ts — liên kết với bản tiếng Anh mcbrother.net (cùng dữ liệu, dịch tự động).
// Chỉ bật khi đặt NEXT_PUBLIC_EN_SITE_URL (vd https://mcbrother.net). Chưa đặt -> không thêm gì
// (tránh trỏ hreflang/link tới web chưa chạy).
// Dùng được cả server (metadata) lẫn client (Header).

export const EN_SITE_URL = (process.env.NEXT_PUBLIC_EN_SITE_URL || "").trim().replace(/\/$/, "");

// Trang tĩnh của web này -> trang tương ứng bên mcbrother.net
const STATIC: Record<string, string> = {
  "/": "/en",
  "/san-pham": "/en/products",
  "/tin-tuc": "/en/news",
  "/gioi-thieu": "/en/about",
  "/lien-he": "/en/contact",
  "/tim-kiem": "/en/products",
  "/chinh-sach-bao-hanh-giao-hang": "/en/about",
};

/** Đường dẫn trên web này -> URL bản tiếng Anh (null nếu chưa bật) */
export function enUrlFor(pathname: string | null | undefined): string | null {
  if (!EN_SITE_URL) return null;
  const p = (pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (STATIC[p]) return EN_SITE_URL + STATIC[p];
  let m = p.match(/^\/san-pham\/([^/]+)$/);
  if (m) return `${EN_SITE_URL}/en/products/${m[1]}`;
  m = p.match(/^\/tin-tuc\/([^/]+)$/);
  if (m) return `${EN_SITE_URL}/en/news/${m[1]}`;
  if (p.startsWith("/admin") || p.startsWith("/api")) return `${EN_SITE_URL}/en`;
  m = p.match(/^\/([^/]+)$/); // còn lại: /<slug> là trang danh mục
  if (m) return `${EN_SITE_URL}/en/category/${m[1]}`;
  return `${EN_SITE_URL}/en`;
}

/**
 * metadata.alternates.languages cho 1 trang: vi = trang này, en + x-default = bản bên mcbrother.net.
 * Phải khớp với khai báo bên mcbrother.net (hreflang 2 chiều thì Google mới dùng).
 * Trả undefined khi chưa bật hoặc trang bị ẩn (noindex) — bên .net cũng không có trang đó.
 */
export function langAlternates(viUrl: string, pathname: string, opts: { noindex?: boolean } = {}) {
  const en = enUrlFor(pathname);
  if (!en || opts.noindex) return undefined;
  return { vi: viUrl, en, "x-default": en };
}
