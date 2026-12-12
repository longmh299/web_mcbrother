// app/admin/products/new/page.tsx
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { getKhoQuote } from "@/lib/web-kho";
import ProductForm, { type ProductFormData } from "@/components/admin/ProductForm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// AI viết bài có thể mất 1–2 phút
export const maxDuration = 300;

const EMPTY: ProductFormData = {
  name: "",
  slug: "",
  sku: "",
  price: null,
  categoryId: null,
  short: "",
  description: "",
  coverImage: "",
  images: [],
  videoUrl: "",
  published: true,
  isFeatured: false,
  power: "",
  voltage: "",
  weight: "",
  dimensions: "",
  functions: "",
  material: "",
  warranty: "12 tháng",
  attributes: [],
  specTable: null,
  faqs: [],
  metaTitle: "",
  metaDescription: "",
  canonicalUrl: "",
  ogImage: "",
  noindex: false,
  nofollow: false,
};

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ cat?: string; baogia?: string }>;
}) {
  const { cat, baogia } = await searchParams;
  // /admin/products/new?baogia=<id> → viết bài từ báo giá trong web kho
  const quote = baogia ? await getKhoQuote(baogia).catch(() => null) : null;
  const categories = await prisma.category.findMany({
    orderBy: [{ order: "asc" }, { name: "asc" }],
    select: { id: true, name: true, parentId: true },
  });
  // /admin/products/new?cat=3 → chọn sẵn danh mục
  const categoryId = categories.some((c) => c.id === Number(cat)) ? Number(cat) : null;

  return (
    <ProductForm key={quote?.id || "moi"} initial={{ ...EMPTY, categoryId }} categories={categories} siteUrl={SITE_URL} quote={quote} />
  );
}
