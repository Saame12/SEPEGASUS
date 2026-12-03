# SMA — Store Management App

Ứng dụng Expo / React Native dành cho **nhân viên bán hàng**, dùng chung MySQL
với BEW (khách hàng) và SMW (quản lý cửa hàng). Điện thoại chỉ gọi bridge SMA;
không kết nối trực tiếp MySQL. Trang /employee.html là web kiểm thử cũ, không phải SMA.

## Chạy trên điện thoại

Yêu cầu Node.js 22.13+, MySQL cấu hình tại BEW/.env, Expo Go tương thích SDK 58.
Máy tính và điện thoại dùng cùng Wi-Fi.

Terminal 1 — backend tại thư mục SE:

```powershell
cd SEPEGASUS
npm run install:services
npm start
```

Terminal 2 — ứng dụng:

```powershell
cd SEPEGASUS\SMA
npm ci
npm start
```

Quét QR trong terminal bằng Expo Go trên Android hoặc Camera trên iPhone.
Lần sau chỉ cần chạy npm start ở hai terminal tương ứng.
SMA tự ưu tiên IP Wi-Fi để gọi cổng 4320. Bridge mặc định lắng nghe
0.0.0.0:4320; BEW ở 4318 và SMW ở 4317. Cho phép Node.js qua Windows
Firewall trên mạng riêng nếu điện thoại không kết nối được.

Nếu chọn sai card mạng, tạo SMA/.env từ .env.example và đặt
EXPO_PUBLIC_SMA_API_URL=http://IP_LAN_MAY_TINH:4320, sau đó chạy lại Expo.
Không dùng localhost, 127.0.0.1 hay 0.0.0.0 làm URL trên điện thoại.
Biến EXPO_PUBLIC_ chỉ chứa URL, không chứa thông tin MySQL.
Nếu giới hạn bridge về máy tính bằng SMA_HOST=127.0.0.1, điện thoại thật
không truy cập được. Không cần mở BEW hay MySQL ra mạng LAN.

## Android Emulator

Khởi động emulator có Expo Go rồi chạy tại SMA:

```powershell
npm run android
```

Lệnh tự dùng http://10.0.2.2:4320. Windows không chạy iOS Simulator;
dùng iPhone thật với Expo Go.

## Tài khoản và luồng sử dụng

Nếu đã nạp dữ liệu mẫu: staff.q1@pegasus.test, mật khẩu Demo@12345.
Chỉ nhân viên bán hàng đang hoạt động, có cửa hàng, được đăng nhập SMA.
Quản lý dùng SMW; khách dùng BEW. Không chạy lại seed trên database có dữ liệu.

- Tra cứu SKU, giá và tồn khả dụng; không có chức năng tự điều chỉnh tồn kho.
- Tạo giỏ và đơn offline, lấy báo giá từ backend chung, mô phỏng thẻ/QR hoặc tiền mặt.
- Xem đơn online được gán đúng nhân viên và đơn offline của mình.
- Xem hồ sơ, KPI và hoa hồng cá nhân. SMW cập nhật Received/Finished.
- Kéo xuống để cập nhật; dữ liệu cũng tải lại khi quay về app từ nền.

Thử luồng: BEW đặt đơn → SMW tiếp nhận và gán nhân viên → SMA của nhân viên
được gán hiển thị đơn. Tạo đơn tại quầy trên SMA → SMW xác nhận giao hàng/thu
tiền và hoàn tất → quay về SMA kiểm tra trạng thái/KPI. Nếu kết nối gián đoạn
lúc tạo đơn, kiểm tra danh sách đơn trước khi gửi lại.

## Kiểm tra

npm test tại SMA kiểm tra logic và bridge. npm test tại SE kiểm tra liên thông
trên MySQL tạm riêng. npx expo install --check kiểm tra SDK;
npx expo export --platform android --platform ios kiểm tra đóng gói.
Kiểm thử bridge và bundle không thay thế việc chạy trên điện thoại thật.

Tài liệu: [Expo Go](https://docs.expo.dev/get-started/start-developing/),
[biến môi trường Expo](https://docs.expo.dev/guides/environment-variables/).
