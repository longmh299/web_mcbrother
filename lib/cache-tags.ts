// lib/cache-tags.ts
// Tên "tag" cho dữ liệu được cache bằng unstable_cache.
// Khi sửa dữ liệu trong admin (Server Action), gọi updateTag(TAG) để xoá cache ngay.

/** Danh sách bài viết + chuyên mục ở trang /tin-tuc */
export const NEWS_LIST_TAG = "news-list";

/** Cây danh mục dùng ở header (menu) và footer */
export const NAV_CATEGORIES_TAG = "nav-categories";
