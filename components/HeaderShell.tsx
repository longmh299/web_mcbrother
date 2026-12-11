// components/HeaderShell.tsx
import { prisma } from "@/lib/prisma";
import { unstable_cache } from "next/cache";
import { NAV_CATEGORIES_TAG } from "@/lib/cache-tags";
import Header from "./Header";


type Cat = {
  id: number;
  name: string;
  slug: string;
  children?: Cat[];
};

// Cây danh mục cho menu: header nằm ở layout nên chạy ở MỌI trang. Các trang động
// (/tin-tuc, /tim-kiem) trước đây truy vấn lại mỗi lượt xem → cache 1 giờ,
// sửa danh mục trong admin sẽ xoá cache ngay (updateTag(NAV_CATEGORIES_TAG)).
const getNavCategories = unstable_cache(
  async () => {
    // Chỉ lấy đúng các cột Header dùng (id, name, slug, ogImage) — trước đây lấy toàn bộ cột
    // (meta, canonical, banner…) của 3 cấp danh mục rồi gửi xuống trình duyệt ở MỌI trang.
    const base = { id: true, name: true, slug: true, ogImage: true } as const;
    return prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ order: "asc" }, { name: "asc" }],
      select: {
        ...base,
        children: {
          orderBy: [{ order: "asc" }, { name: "asc" }],
          select: {
            ...base,
            children: {
              orderBy: [{ order: "asc" }, { name: "asc" }],
              select: base,
            },
          },
        },
      },
    });
  },
  ["header-nav-categories"],
  { revalidate: 3600, tags: [NAV_CATEGORIES_TAG] }
);

export default async function HeaderShell() {
  const categories = await getNavCategories();

  // optional: filter slug null (an toàn SEO)
const clean = categories.map((c) => ({
  ...c,
  children: c.children?.map((sub) => ({
    ...sub,
    children: sub.children ?? [],
  })),
}));

  // console.log("HEADER TREE:", JSON.stringify(clean, null, 2));

  return <Header categories={clean} />;
}