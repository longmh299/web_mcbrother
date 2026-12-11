-- Sửa 10 slug đang chạy nhưng bị mất chữ "đ" (lỗi slugify cũ), 12/2026.
-- Làm giống hệt khi đổi slug trong admin (lib/slug-redirect.ts → recordSlugChange):
--   1) đổi slug, 2) chuyển các redirect cũ đang trỏ về slug lỗi sang slug mới, 3) thêm redirect slug lỗi → slug mới.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại lần 2 cũng không sao (không có gì thay đổi).
-- Chạy xong: Redeploy trên Vercel để xoá cache trang cũ.

begin;

-- product: may-chiet-rot-em-vien-tu-dong-chinh-xac-cao → may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao
update "Product" set slug = 'may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao', "updatedAt" = now() where slug = 'may-chiet-rot-em-vien-tu-dong-chinh-xac-cao';
delete from "SlugRedirect" where "fromSlug" = 'may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao';
update "SlugRedirect" set "toSlug" = 'may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao' where "entityType" = 'product' and "toSlug" = 'may-chiet-rot-em-vien-tu-dong-chinh-xac-cao';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-chiet-rot-em-vien-tu-dong-chinh-xac-cao'), 'may-chiet-rot-em-vien-tu-dong-chinh-xac-cao', 'may-chiet-rot-dem-vien-tu-dong-chinh-xac-cao', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-ong-nap-chai-nhua-thuy-tinh-ban-tu-dong → may-dong-nap-chai-nhua-thuy-tinh-ban-tu-dong
update "Product" set slug = 'may-dong-nap-chai-nhua-thuy-tinh-ban-tu-dong', "updatedAt" = now() where slug = 'may-ong-nap-chai-nhua-thuy-tinh-ban-tu-dong';
delete from "SlugRedirect" where "fromSlug" = 'may-dong-nap-chai-nhua-thuy-tinh-ban-tu-dong';
update "SlugRedirect" set "toSlug" = 'may-dong-nap-chai-nhua-thuy-tinh-ban-tu-dong' where "entityType" = 'product' and "toSlug" = 'may-ong-nap-chai-nhua-thuy-tinh-ban-tu-dong';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-ong-nap-chai-nhua-thuy-tinh-ban-tu-dong'), 'may-ong-nap-chai-nhua-thuy-tinh-ban-tu-dong', 'may-dong-nap-chai-nhua-thuy-tinh-ban-tu-dong', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-han-tui-dap-chan-uong-han-lon → may-han-tui-dap-chan-duong-han-lon
update "Product" set slug = 'may-han-tui-dap-chan-duong-han-lon', "updatedAt" = now() where slug = 'may-han-tui-dap-chan-uong-han-lon';
delete from "SlugRedirect" where "fromSlug" = 'may-han-tui-dap-chan-duong-han-lon';
update "SlugRedirect" set "toSlug" = 'may-han-tui-dap-chan-duong-han-lon' where "entityType" = 'product' and "toSlug" = 'may-han-tui-dap-chan-uong-han-lon';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-han-tui-dap-chan-uong-han-lon'), 'may-han-tui-dap-chan-uong-han-lon', 'may-han-tui-dap-chan-duong-han-lon', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-em-vien-thuoc-tu-dong → may-dem-vien-thuoc-tu-dong
update "Product" set slug = 'may-dem-vien-thuoc-tu-dong', "updatedAt" = now() where slug = 'may-em-vien-thuoc-tu-dong';
delete from "SlugRedirect" where "fromSlug" = 'may-dem-vien-thuoc-tu-dong';
update "SlugRedirect" set "toSlug" = 'may-dem-vien-thuoc-tu-dong' where "entityType" = 'product' and "toSlug" = 'may-em-vien-thuoc-tu-dong';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-em-vien-thuoc-tu-dong'), 'may-em-vien-thuoc-tu-dong', 'may-dem-vien-thuoc-tu-dong', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-lam-vien-nang-ban-tu-ong → may-lam-vien-nang-ban-tu-dong
update "Product" set slug = 'may-lam-vien-nang-ban-tu-dong', "updatedAt" = now() where slug = 'may-lam-vien-nang-ban-tu-ong';
delete from "SlugRedirect" where "fromSlug" = 'may-lam-vien-nang-ban-tu-dong';
update "SlugRedirect" set "toSlug" = 'may-lam-vien-nang-ban-tu-dong' where "entityType" = 'product' and "toSlug" = 'may-lam-vien-nang-ban-tu-ong';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-lam-vien-nang-ban-tu-ong'), 'may-lam-vien-nang-ban-tu-ong', 'may-lam-vien-nang-ban-tu-dong', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-xay-au-lanh → may-xay-dau-nanh
update "Product" set slug = 'may-xay-dau-nanh', "updatedAt" = now() where slug = 'may-xay-au-lanh';
delete from "SlugRedirect" where "fromSlug" = 'may-xay-dau-nanh';
update "SlugRedirect" set "toSlug" = 'may-xay-dau-nanh' where "entityType" = 'product' and "toSlug" = 'may-xay-au-lanh';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-xay-au-lanh'), 'may-xay-au-lanh', 'may-xay-dau-nanh', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- product: may-em-vien-nen-vien-nang-tu-dong → may-dem-vien-nen-vien-nang-tu-dong
update "Product" set slug = 'may-dem-vien-nen-vien-nang-tu-dong', "updatedAt" = now() where slug = 'may-em-vien-nen-vien-nang-tu-dong';
delete from "SlugRedirect" where "fromSlug" = 'may-dem-vien-nen-vien-nang-tu-dong';
update "SlugRedirect" set "toSlug" = 'may-dem-vien-nen-vien-nang-tu-dong' where "entityType" = 'product' and "toSlug" = 'may-em-vien-nen-vien-nang-tu-dong';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-em-vien-nen-vien-nang-tu-dong'), 'may-em-vien-nen-vien-nang-tu-dong', 'may-dem-vien-nen-vien-nang-tu-dong', 'product')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- post: may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-en-tu-dong → may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-den-tu-dong
update "Post" set slug = 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-den-tu-dong', "updatedAt" = now() where slug = 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-en-tu-dong';
delete from "SlugRedirect" where "fromSlug" = 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-den-tu-dong';
update "SlugRedirect" set "toSlug" = 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-den-tu-dong' where "entityType" = 'post' and "toSlug" = 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-en-tu-dong';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-en-tu-dong'), 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-en-tu-dong', 'may-dan-nhan-chai-tron-cach-chon-dung-tu-thu-cong-den-tu-dong', 'post')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- post: may-ong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may → may-dong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may
update "Post" set slug = 'may-dong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may', "updatedAt" = now() where slug = 'may-ong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may';
delete from "SlugRedirect" where "fromSlug" = 'may-dong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may';
update "SlugRedirect" set "toSlug" = 'may-dong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may' where "entityType" = 'post' and "toSlug" = 'may-ong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-ong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may'), 'may-ong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may', 'may-dong-goi-la-gi-phan-loai-nguyen-ly-cach-chon-may', 'post')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

-- post: may-dong-goi-tu-dong-la-gi-cach-chon-ung-cho-tung-loai-san-pham → may-dong-goi-tu-dong-la-gi-cach-chon-dung-cho-tung-loai-san-pham
update "Post" set slug = 'may-dong-goi-tu-dong-la-gi-cach-chon-dung-cho-tung-loai-san-pham', "updatedAt" = now() where slug = 'may-dong-goi-tu-dong-la-gi-cach-chon-ung-cho-tung-loai-san-pham';
delete from "SlugRedirect" where "fromSlug" = 'may-dong-goi-tu-dong-la-gi-cach-chon-dung-cho-tung-loai-san-pham';
update "SlugRedirect" set "toSlug" = 'may-dong-goi-tu-dong-la-gi-cach-chon-dung-cho-tung-loai-san-pham' where "entityType" = 'post' and "toSlug" = 'may-dong-goi-tu-dong-la-gi-cach-chon-ung-cho-tung-loai-san-pham';
insert into "SlugRedirect" (id, "fromSlug", "toSlug", "entityType") values ('fixd_' || md5('may-dong-goi-tu-dong-la-gi-cach-chon-ung-cho-tung-loai-san-pham'), 'may-dong-goi-tu-dong-la-gi-cach-chon-ung-cho-tung-loai-san-pham', 'may-dong-goi-tu-dong-la-gi-cach-chon-dung-cho-tung-loai-san-pham', 'post')
  on conflict ("fromSlug") do update set "toSlug" = excluded."toSlug", "entityType" = excluded."entityType";

commit;

-- Kiểm tra: phải ra 10 dòng
select "entityType", "fromSlug", "toSlug" from "SlugRedirect" where id like 'fixd_%' order by 1, 2;
