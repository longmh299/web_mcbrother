-- Lưu cuộc chat với bot. Chạy trên database của web mc (Supabase).
CREATE TABLE IF NOT EXISTS "ChatSession" (
  "id"         TEXT PRIMARY KEY,
  "messages"   JSONB NOT NULL DEFAULT '[]',
  "unanswered" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "phone"      TEXT,
  "page"       TEXT,
  "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "ChatSession_updatedAt_idx" ON "ChatSession" ("updatedAt");
-- khoá truy cập qua API công khai của Supabase
ALTER TABLE "ChatSession" ENABLE ROW LEVEL SECURITY;
