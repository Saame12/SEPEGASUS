# SMA — Ứng dụng nhân viên

Hướng dẫn chạy ba ứng dụng, tài khoản mẫu và phạm vi nghiệp vụ hiện hành: [README chung](../README.md).

Thiết kế schema và transaction: [database chung](../database-design.md). Kết quả kiểm thử: [verification](../verification.md).

Màn hình đăng nhập chỉ hiển thị Email và Mật khẩu. URL bridge lấy từ `EXPO_PUBLIC_SMA_API_URL` trong `.env`, dạng `http://IP-WIFI-MÁY-TÍNH:4320`, không thêm `/api` hoặc `/login`. Nếu Expo Go còn giữ cấu hình/giao diện cũ, dùng Reload để tải lại ứng dụng; khởi động lại Expo bằng `npm.cmd start -- --clear` nếu cần.

Tài khoản mẫu `staff.q1@v0tech.vn` chỉ có sau khi tạo dữ liệu mẫu. Với database riêng đã có cửa hàng ID 1, chạy `node scripts/setup-sma-demo.js` tại thư mục BEW để bổ sung tài khoản này. Lệnh không đổi mật khẩu hoặc phân công của tài khoản đã tồn tại.
