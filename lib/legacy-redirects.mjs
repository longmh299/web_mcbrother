// lib/legacy-redirects.mjs
// 301 cho các URL cũ Google Search Console báo 404 (12/2026):
// - slug cũ bị mất chữ "đ" (lỗi slugify cũ: "đóng gói" → "ong-goi"), đã sửa thành slug đúng
// - sản phẩm/danh mục đã đổi tên hoặc gộp
// - trang của website cũ (.html, /tags/, /product/)
// Không redirect các URL rác dạng /san-pham.html?xxx=... (spam từ lần web cũ bị hack 2024): để 404 là đúng.
// Lưu ý: source KHÔNG được trùng URL đang có thật, nếu không trang thật sẽ bị chuyển đi.

/** @type {{ source: string, destination: string }[]} */
const LEGACY = [
  { source: "/san-pham/may-chiet-rot-em-vien-tu-ong-chinh-xac-cao", destination: "/san-pham/may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao" },
  { source: "/san-pham/may-dan-thung-carton-hai-mat-fxj-6050", destination: "/san-pham/may-dan-thung-carton-hai-mat" },
  { source: "/san-pham/may-dan-thung-carton-ban-tu-dong-mh-fj-1aw", destination: "/san-pham/may-dan-thung-carton-ban-tu-dong" },
  { source: "/san-pham/may-anh-xop-kem", destination: "/san-pham/may-danh-xop-kem" },
  { source: "/san-pham/may-nghien", destination: "/may-nghien-thuc-pham" },
  { source: "/san-pham/may-dan-hop-giay-bang-keo-nong-chay-ck-h025", destination: "/san-pham/may-dan-hop-giay-bang-keo-nong-loai-lan-keo" },
  { source: "/san-pham/may-chiet-rot-vien-nang-tu-ong", destination: "/san-pham/may-chiet-rot-vien-nang-tu-dong" },
  { source: "/san-pham/may-ong-vi-tu-ong", destination: "/san-pham/may-dong-vi-tu-dong" },
  { source: "/san-pham/may-ong-hoa-shr2000-30", destination: "/san-pham/may-dong-hoa-shr2000-30" },
  { source: "/san-pham/may-xay-cafe-gia-inh", destination: "/san-pham/may-xay-cafe-gia-dinh" },
  { source: "/san-pham/may-dan-nhan-decal-chai-tron-tu-dong-ch-200", destination: "/san-pham/may-dan-nhan-decal-chai-tron-tu-dong" },
  { source: "/san-pham/may-dong-goi-rut-mang-co-pof-tu-dong-dql-5545-dsd-4520", destination: "/san-pham/may-dong-goi-rut-mang-co-pof-tu-dong" },
  { source: "/san-pham/may-hut-chan-khong-ngoai-dzq", destination: "/san-pham/may-hut-chan-khong-ngoai" },
  { source: "/san-pham/may-rut-mang-co", destination: "/may-rut-mang-co-may-boc-mang-co" },
  { source: "/san-pham/may-em-vien-nen-vien-nang-tu-ong", destination: "/san-pham/may-dem-vien-nen-vien-nang-tu-dong" },
  { source: "/san-pham/may-em-vien-thuoc-tu-ong", destination: "/san-pham/may-dem-vien-thuoc-tu-dong" },
  { source: "/san-pham/may-in-date-tren-lo-dang-man-xoay", destination: "/san-pham/may-in-date-tren-lo-dang-mam-xoay-tdy-380" },
  { source: "/san-pham/may-rut-mang-co-dsc-4520", destination: "/san-pham/may-rut-mang-co-dsc4520" },
  { source: "/san-pham/may-cat-rau-cu-qua-a-nang-sh-100", destination: "/san-pham/may-cat-rau-cu-qua-da-nang-sh-100" },
  { source: "/san-pham/may-han-tui-dap-tay-sf200-sf300", destination: "/san-pham/may-han-tui-dap-tay" },
  { source: "/san-pham/may-cat-cu-qua-a-nang-bc", destination: "/san-pham/may-cat-cu-qua-da-nang-bc" },
  { source: "/san-pham/may-han-tui-lien-tuc-hut-chan-khong-thoi-khi-lf1080b", destination: "/san-pham/may-han-tui-lien-tuc-hut-chan-khong-thoi-khi" },
  { source: "/linh-kien-may-ong-goi", destination: "/linh-kien-may-dong-goi" },
  { source: "/may-ong-thung-may-ong-hop", destination: "/may-dong-thung-may-dong-hop" },
  { source: "/may-em-vien-thuoc-tu-ong", destination: "/may-dem-vien-thuoc-tu-dong" },
  { source: "/may-rut-mang-co-may-cat-dan-mang-co-may-ong-goi-mang-co", destination: "/may-rut-mang-co-may-boc-mang-co" },
  { source: "/may-chiet-rot-ong-chai-tu-ong", destination: "/may-chiet-rot-dong-chai-tu-dong" },
  { source: "/may-lam-vien-nang-ban-tu-ong", destination: "/may-lam-vien-nang" },
  { source: "/may-che-bien-rau-qua", destination: "/may-che-bien-rau-cu" },
  { source: "/tin-tuc/buong-on-vs-buong-oi-chon-may-hut-chan-khong-nao", destination: "/tin-tuc/buong-don-vs-buong-doi-chon-may-hut-chan-khong-nao" },
  { source: "/tin-tuc/combo-may-mang-co-ban-tu-ong-vs-tu-ong-nen-chon-loai-nao", destination: "/tin-tuc/combo-may-mang-co-ban-tu-dong-vs-tu-dong-nen-chon-loai-nao" },
  { source: "/index.html", destination: "/" },
  { source: "/lien-he.html", destination: "/lien-he" },
  { source: "/gioi-thieu.html", destination: "/gioi-thieu" },
  { source: "/career.html", destination: "/lien-he" },
  { source: "/tags/may-han-tui-hut-chan-khong-lien-tuc", destination: "/san-pham/may-han-tui-lien-tuc-hut-chan-khong-thoi-khi" },
  { source: "/tags/may-han-tui-pe", destination: "/may-han-tui" },
  { source: "/tags/may-cat-dan-mang-co-pof-tu-dong", destination: "/san-pham/may-rut-mang-co-pof-tu-dong" },
  { source: "/tags/may-kit-mieng-bao", destination: "/may-han-tui" },
  { source: "/tags/may-dong-goi-rut-mang-co-pof", destination: "/san-pham/may-dong-goi-rut-mang-co-pof-tu-dong" },
  { source: "/tags/may-dan-hop-bang-keo-nong-chay", destination: "/san-pham/may-dan-hop-giay-bang-keo-nong-loai-lan-keo" },
  { source: "/tags/may-cat-dan-mang-co-pof-ban-tu-dong", destination: "/may-rut-mang-co-may-boc-mang-co" },
  { source: "/product/pof-film-seal-cuting-and-shrink", destination: "/san-pham/may-dong-goi-rut-mang-co-pof-tu-dong" },
  { source: "/tin-tuc/may-ep-dau-thuc-vat-gia-dinh.html", destination: "/may-ep-dau-thuc-vat" },
  { source: "/tin-tuc/uu-diem-may-nghien-hat-kho-cao-cap-trong-doi-song.html", destination: "/may-nghien-thuc-pham" },
  { source: "/tin-tuc/huongdancachsudungmaylamvienhoandongy.html", destination: "/may-lam-vien-nang" },
  { source: "/tin-tuc/may-tach-hat-qua-nhau.html", destination: "/che-bien-thuc-pham" },
  { source: "/tin-tuc/dacdiemmaychiet-rotvadanmanglytudong.html", destination: "/may-chiet-rot-dan-mang-ly" },
];

export const legacyRedirects = LEGACY.map((r) => ({ ...r, permanent: true }));
