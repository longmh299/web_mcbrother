-- Đánh dấu báo giá (bên web kho) đã viết bài / bỏ qua. Chạy trên database của web mc TRƯỚC khi deploy.
CREATE TABLE IF NOT EXISTS "QuoteWriteUp" (
  "quoteId"        TEXT PRIMARY KEY,
  "status"         TEXT NOT NULL,
  "productId"      INTEGER,
  "quoteUpdatedAt" TIMESTAMP(3) NOT NULL,
  "updatedAt"      TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
-- Supabase: khoá truy cập qua API công khai (web vẫn đọc ghi bình thường qua Prisma)
ALTER TABLE "QuoteWriteUp" ENABLE ROW LEVEL SECURITY;
