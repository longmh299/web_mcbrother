import { legacyRedirects } from './lib/legacy-redirects.mjs';

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Ẩn header "X-Powered-By: Next.js"
  poweredByHeader: false,

  async redirects() {
    return [
      {
        // Bắt mọi request vào www.mcbrother.com.vn → redirect 301 về bản non-www
        source: '/:path*',
        has: [{ type: 'host', value: 'www.mcbrother.com.vn' }],
        destination: 'https://mcbrother.com.vn/:path*',
        permanent: true,
      },
      {
        // URL danh mục cũ /danh-muc/<slug> → URL hiện tại /<slug>
        source: '/danh-muc/:slug',
        destination: '/:slug',
        permanent: true,
      },
      {
        // URL sản phẩm .html của website cũ → /san-pham/<slug>
        // Bắt được cả các dạng:
        //   /san-pham/<sp>.html
        //   /san-pham/<danh-muc>/<sp>.html
        //   /san-pham/<danh-muc>/san-pham/<sp>.html   (link tương đối lỗi của site cũ)
        // Nếu slug cũ đã đổi tên, trang /san-pham/[slug] tự tra bảng slugRedirect để chuyển tiếp.
        source: '/san-pham/:path*/:prod([^/.]+).html',
        destination: '/san-pham/:prod',
        permanent: true,
      },
      // Slug sản phẩm cũ đã đổi tên, Google vẫn còn hiển thị (Search Console 12/2026) → 301 về trang mới
      {
        source: '/san-pham/may-hut-chan-khong-buong-sau-cong-nghiep-dz-400-2d',
        destination: '/san-pham/may-hut-chan-khong-buong-sau-cong-nghiep',
        permanent: true,
      },
      {
        source: '/san-pham/may-hut-chan-khong-cong-nghiep-dz-500-2e',
        destination: '/san-pham/may-hut-chan-khong-cong-nghiep',
        permanent: true,
      },
      {
        source: '/san-pham/may-got-qua-bi-ngo-tron-tu-ong',
        destination: '/san-pham/may-got-qua-bi-ngo-tron-tu-dong',
        permanent: true,
      },
      {
        source: '/san-pham/may-dan-nhan-decal-chai-tron-tu-ong',
        destination: '/san-pham/may-dan-nhan-decal-chai-tron-tu-dong',
        permanent: true,
      },
      // Các URL cũ khác Search Console báo 404 → xem lib/legacy-redirects.mjs
      ...legacyRedirects,
    ];
  },

  images: {
    // Ưu tiên AVIF (nhẹ hơn), fallback WebP
    formats: ['image/avif', 'image/webp'],
    // Chỉ tối ưu ảnh từ các nguồn tin cậy (không dùng hostname '*').
    // Nếu terminal báo: hostname "abc.com" is not configured → thêm 1 dòng cho domain đó.
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'mcbrother.net' },
      { protocol: 'https', hostname: 'mcbrother.com.vn' },
    ],
  },
};

export default nextConfig;
