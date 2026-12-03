# Cài đặt BEW, SMA và SMW

## 1. Phạm vi và địa chỉ

BEW và SMW là website. **SMA là App Expo/React Native trên điện thoại cho nhân
viên bán hàng.** Ba phân hệ dùng chung backend BEW và MySQL.

| Phân hệ / dịch vụ | Người dùng | Địa chỉ |
| --- | --- | --- |
| BEW — Business E-comm Web | Khách hàng | http://127.0.0.1:4318/ |
| SMW — Store Management Web | Quản lý cửa hàng | http://127.0.0.1:4317/ |
| SMA — Store Management App | Nhân viên bán hàng | Quét QR Expo bằng điện thoại |
| Bridge SMA | API kết nối App với BEW | Cổng 4320; điện thoại dùng IP Wi-Fi của máy tính |
| Cổng chọn vai trò | Hướng dẫn chọn kênh | http://127.0.0.1:4318/portal |
| Metro | Máy chủ phát triển Expo | Thường cổng 8081, xem terminal |

WMW — Warehouse Management Web dành cổng **4319**; BMW — Business Management
Web dành cổng **4321**. Hai phân hệ này chưa được triển khai trong checkout;
Thư mục `WMW` hiện chỉ giữ chỗ cho kho tổng. `/employee.html` chỉ là web kiểm
thử cũ, không phải SMA.

## 2. Chuẩn bị và lấy mã nguồn

- Node.js **22.13 trở lên**, npm và Git.
- MySQL **8** đang chạy; biết tài khoản, mật khẩu và cổng MySQL.
- Expo Go tương thích **SDK 58** trên điện thoại cùng Wi-Fi với máy tính.
- Các lệnh dưới đây dùng PowerShell. Nếu `npm` bị chặn bởi Execution Policy,
  dùng `npm.cmd` thay thế, không cần đổi chính sách hệ thống.

```powershell
git clone --branch method-SOLID-OOP --single-branch https://github.com/Saame12/SEPEGASUS.git
cd SEPEGASUS
```

Nếu đã có mã nguồn, mở terminal ở thư mục chứa `package.json`, `BEW`, `SMA`,
`SMW`, không cần clone lại. Các lệnh phần 3–5 chạy tại thư mục gốc này.

## 3. Cài dependencies

```powershell
npm run install:services
npm run install:mobile
```

Lệnh đầu cài BEW/SMW; lệnh sau cài Expo/React Native cho SMA.

## 4. MySQL và dữ liệu mẫu — cài lần đầu

Tạo cấu hình nếu chưa có rồi mở để chỉnh:

```powershell
if (!(Test-Path BEW/.env)) { Copy-Item BEW/.env.example BEW/.env }
notepad BEW/.env
```

```dotenv
PORT=4318
HOST=127.0.0.1
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=MAT_KHAU_MYSQL_CUA_BAN
DB_NAME=pegasus_bew
BEW_RESERVATION_MINUTES=30
```

Điền tài khoản/mật khẩu MySQL thực tế. Nếu mật khẩu có ký tự `#`, đặt giá trị
trong ngoặc kép. Không commit `.env` hay đưa thông tin MySQL vào App.

```powershell
npm run db:setup
```

Lệnh tự tạo database `DB_NAME` nếu chưa có và tạo bảng; không cần tạo trước
trong Workbench. Tài khoản MySQL cần quyền tạo database/bảng tương ứng.

**Chỉ khi database vừa tạo và chưa có dữ liệu**, nạp mẫu:

```powershell
npm run demo:seed
```

Bộ mẫu: 2 cửa hàng, 8 SKU, 7 tài khoản, 19 đơn, tồn kho, KPI, khuyến mãi.
Script từ chối nếu đã có dữ liệu nghiệp vụ; không dùng seed để reset.
Không xóa database đang có để cài lại. Git giữ script tạo dữ liệu mẫu, không
chứa bản dump database hay mật khẩu cá nhân trên máy.

## 5. Chạy BEW, SMW và bridge SMA

Terminal 1, ở thư mục gốc:

```powershell
npm start
```

Giữ terminal mở. Lệnh chạy BEW **4318**, SMW **4317**, bridge SMA **4320**.
Mở BEW/SMW bằng địa chỉ phần 1. Không chạy server JSON cũ riêng trong SMW
song song với bản tích hợp.

## 6. Chạy SMA trên điện thoại

Terminal 2, ở thư mục gốc:

```powershell
npm run start:mobile
```

Hoặc vào thư mục `SMA` rồi chạy `npm start`. Quét QR trong terminal bằng
Expo Go trên Android hoặc Camera trên iPhone. Dùng Expo Go hỗ trợ SDK 58.
SMA tự ưu tiên IP Wi-Fi, ví dụ `http://192.168.1.11:4320`. Bridge mặc định
lắng nghe `0.0.0.0:4320` cho điện thoại cùng Wi-Fi.

Nếu chọn sai IP do có nhiều card mạng:

```powershell
if (!(Test-Path SMA/.env)) { Copy-Item SMA/.env.example SMA/.env }
notepad SMA/.env
ipconfig
```

Lấy IPv4 của Wi-Fi đang dùng và đặt trong `SMA/.env`, rồi chạy lại Expo:

```dotenv
EXPO_PUBLIC_SMA_API_URL=http://IP_WIFI_MAY_TINH:4320
```

Không dùng `localhost`, `127.0.0.1` hoặc `0.0.0.0` làm URL cho điện thoại thật.
Mở `http://IP_WIFI_MAY_TINH:4320/health` trong trình duyệt điện thoại để kiểm
tra bridge: phải trả `ok: true` và `service: sma-bridge`. Cho phép Node.js
qua Windows Firewall trên mạng riêng nếu bị chặn. Không cần mở MySQL ra LAN.

**Android Emulator:** khởi động emulator có Expo Go, rồi tại gốc dự án chạy:

```powershell
cd SMA
npm run android
```

Lệnh tự dùng `http://10.0.2.2:4320`. Windows không chạy iOS Simulator;
dùng iPhone thật để thử iOS. App chỉ nhận tài khoản nhân viên đang hoạt động,
đã được phân công cửa hàng; quản lý dùng SMW và khách hàng dùng BEW.

## 7. Tài khoản mẫu

Mật khẩu chung: **Demo@12345**. Các tài khoản chỉ tồn tại sau khi nạp mẫu.

| Vai trò | Kênh | Email |
| --- | --- | --- |
| Khách hàng | BEW | customer@pegasus.test |
| Khách mới | BEW | customer2@pegasus.test |
| Nhân viên Quận 1 | SMA | staff.q1@pegasus.test |
| Nhân viên Quận 1 B | SMA | staff.q1b@pegasus.test |
| Nhân viên Thủ Đức | SMA | staff.td@pegasus.test |
| Quản lý Quận 1 | SMW | manager.q1@pegasus.test |
| Quản lý Thủ Đức | SMW | manager.td@pegasus.test |

## 8. Thử luồng hoạt động

1. Khách đặt đơn online trên BEW → quản lý nhận đơn và gán đúng một nhân viên
   tại SMW → nhân viên xem đơn được giao trên SMA. Cập nhật trạng thái tại SMW,
   sau đó tải lại BEW/SMA để kiểm tra.
2. Nhân viên tạo giỏ/đơn offline trên SMA, nhập khách, lấy báo giá, thanh toán
   mô phỏng/tiền mặt → SMW thấy đơn → quản lý xác nhận nhận hàng/thu tiền và
   hoàn tất → kiểm tra trạng thái, KPI và hoa hồng cá nhân trên SMA.
3. Đối chiếu tồn khả dụng giữa các kênh. Nhân viên chỉ tra cứu tồn, không tự
   điều chỉnh. Nếu tồn/giá thay đổi, tải lại và lấy báo giá mới.
4. Tại SMW, chọn thống kê ngày/tháng/quý/năm và tải PDF/Excel. Đơn phải hoàn
   tất đúng điều kiện mới được ghi nhận doanh thu/KPI.

Thẻ/QR là mô phỏng, không nhập thông tin thẻ thật. Nếu mất mạng khi tạo đơn,
kiểm tra danh sách đơn trước khi gửi lại. Kéo xuống trong SMA để cập nhật;
App cũng tải lại khi quay về từ nền.

## 9. Chạy lần sau và dừng

Bật MySQL → `npm start` tại gốc → terminal khác chạy `npm run start:mobile`
→ quét QR. Không cần cài dependencies hay seed lại. Nhấn `Ctrl+C` tại từng
terminal để dừng backend và Expo.

## 10. Kiểm thử và xử lý lỗi

| Lỗi | Cách xử lý |
| --- | --- |
| MySQL `ECONNREFUSED` | Bật MySQL; kiểm tra DB_HOST/DB_PORT trong BEW/.env. |
| MySQL `Access denied` | Kiểm tra tài khoản, mật khẩu và quyền MySQL. |
| Database chưa tồn tại | Chạy `npm run db:setup` sau khi cấu hình đúng. |
| `EADDRINUSE` | Dừng terminal cũ đang giữ cổng rồi chạy lại. |
| Điện thoại không mở App | Kiểm tra Wi-Fi, QR Expo, Expo Go, Firewall và IP. |
| App không đăng nhập được | Kiểm tra bridge `/health`, backend và tài khoản nhân viên. |
| Expo không tương thích | Dùng Expo Go hỗ trợ SDK 58 theo tài liệu bên dưới. |
| Không thấy đơn online trên SMA | Kiểm tra đúng cửa hàng/nhân viên đã được gán rồi kéo xuống cập nhật. |

Chạy `npm test` ở gốc để kiểm tra ba phần. Tài khoản MySQL phải có quyền
tạo/xóa database kiểm thử `v0_store_test_<pid>`; test không dùng database
nghiệp vụ để tạo đơn thử. Chỉ kiểm tra SMA: `npm --prefix SMA test`.

Tại SMA, chạy `npx expo install --check` để kiểm tra dependencies;
`npx expo export --platform android --platform ios` để kiểm tra bundle.
Bundle không phải APK và không thay thế kiểm thử trên điện thoại thật.

Tài liệu: [Expo Go](https://docs.expo.dev/get-started/start-developing/),
[SDK không tương thích](https://docs.expo.dev/troubleshooting/expo-go-version-mismatch/).

Thiết kế các lớp và nguyên lý SOLID: [architecture.md](architecture.md).
