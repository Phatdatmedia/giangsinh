# Little Winter Story — thiệp Giáng sinh an lành

## Trang thiệp và trang quản trị
- Thiệp: `index.html`
- Quản trị: `admin.html`
- Cấu hình Supabase: `config.js`

Mở bằng static server trong thư mục này, ví dụ `npx serve .`, để Supabase Auth và Storage hoạt động ổn định.

## Cấu hình Supabase
1. Trong Supabase SQL Editor, chạy `supabase-setup.sql`.
2. Tạo user quản trị trong **Authentication → Users**.
3. Trong `config.js`, điền `supabaseUrl` và anon/publishable key vào `supabaseAnonKey`; giữ slug `my-love` hoặc sửa đồng bộ với SQL/policies.
4. Mở `admin.html`, đăng nhập bằng user vừa tạo, cấu hình ảnh và nội dung, rồi bấm **Lưu nội dung**.
5. Mở `index.html` để xem thiệp. Lượt mở được ghi tối đa một lần mỗi session trình duyệt và hiển thị trong admin.

SQL tạo bảng `christmas_cards`, chính sách RLS, RPC đếm lượt và bucket Storage `christmas-photos`. Storage policy cho phép user đã đăng nhập tải ảnh; public chỉ đọc ảnh và thiệp. Nếu slug khác `my-love`, sửa điều kiện policy trong SQL trước khi chạy.

Không đặt service-role key trong frontend. Admin dùng Supabase Auth; SQL mẫu hiện cho mọi authenticated user quyền quản trị bảng và upload bucket, nên chỉ tạo user tin cậy trong project Supabase này.

## Ảnh
Trong admin có thể dán URL ảnh công khai hoặc chọn ảnh tải lên bucket `christmas-photos`. URL được điền tự động; bấm **Lưu nội dung** để lưu vào bảng.

## Video ghi hình (có đồng ý)
Trang quà hỏi xác nhận rõ trước khi bật camera; nếu đồng ý, canvas xem trước được ghi tối đa 60 giây hoặc tới khi xoay thiết bị, rồi gửi vào bucket private. Admin cần đăng nhập Supabase Auth để xem signed URL hết hạn sau 5 phút.

1. Điền URL và anon key trong `config.js` (cả `magic-christmas.html` tải file config này).
2. Chạy phần tạo bucket `christmas-recordings` trong `supabase-setup.sql`.
3. Deploy Edge Function: `supabase functions deploy christmas-recording --no-verify-jwt`.
4. Trong admin, mục **PRIVATE RECORDINGS** tải danh sách và mở video.

Video upload endpoint nhận WebM hoặc MP4 tối đa 25 MB; file lưu private, không public. Không thêm service role key vào frontend.
