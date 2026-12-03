# Pegasus — BEW, SMA, SMW dùng chung MySQL

Hướng dẫn cài đặt: [instruction.md](instruction.md).
Thiết kế OOP/SOLID: [architecture.md](architecture.md).

Tích hợp theo Project Report v0.8. BEW là backend nghiệp vụ và MySQL dùng chung;
SMA và SMW sử dụng cùng tài khoản theo vai trò, tồn kho, khuyến mãi và đơn hàng.

## Chạy toàn bộ

Node.js 22.13+ và MySQL 8. Cấu hình MySQL trong `BEW/.env`, theo `BEW/.env.example`.

```powershell
cd SEPEGASUS
npm run install:services
npm run db:setup
# Chỉ chạy khi database mới trống:
npm run demo:seed
npm start
```

Khi đã cài/nạp mẫu, lần sau chỉ cần `npm start`. Giữ terminal mở và dừng bằng Ctrl+C.
Nhấn Ctrl+F5 sau khi cập nhật giao diện. Không chạy server JSON cũ của SMW song song
với chế độ tích hợp trên cổng 4317.

| Giao diện | Địa chỉ |
| --- | --- |
| Cổng chọn vai trò | http://127.0.0.1:4318/portal |
| BEW — Khách hàng | http://127.0.0.1:4318/ |
| SMW — Quản lý | http://127.0.0.1:4318/smw/ hoặc http://127.0.0.1:4317/ |
| SMA — App nhân viên Expo / React Native | Chạy npm start tại SMA và quét QR bằng Expo Go |
| Bridge SMA | http://IP_LAN_MAY_TINH:4320 (Android Emulator: 10.0.2.2:4320) |
| WMW — Warehouse Management Web | Dự kiến http://127.0.0.1:4319, chưa có triển khai |
| BMW — Business Management Web | Dự kiến http://127.0.0.1:4321, chưa có triển khai |

## Tài khoản và dữ liệu mẫu

Mọi tài khoản mẫu dùng mật khẩu **Demo@12345**. Đây là dữ liệu mô phỏng đồ án.

| Vai trò | Email |
| --- | --- |
| Quản lý Quận 1 | manager.q1@pegasus.test |
| Nhân viên Quận 1 A | staff.q1@pegasus.test |
| Nhân viên Quận 1 B | staff.q1b@pegasus.test |
| Quản lý Thủ Đức | manager.td@pegasus.test |
| Nhân viên Thủ Đức | staff.td@pegasus.test |
| Khách có lịch sử mua và hạng thành viên | customer@pegasus.test |
| Khách mới | customer2@pegasus.test |

Bộ mẫu có 2 cửa hàng, 8 SKU linh kiện, 7 tài khoản, 19 đơn, số dư kho tổng/cửa hàng,
giá vốn, hai khuyến mãi và một yêu cầu bổ sung đang chờ. `CHAIN5` là ưu đãi doanh
nghiệp tự động; `RAM10` áp dụng RAM tại Quận 1 sau ưu đãi doanh nghiệp.

Script `demo:seed` chỉ chấp nhận CSDL trống và ghi trong transaction. Nếu đã có dữ
liệu, script từ chối và không xóa/ghi đè. Không dùng lại seed để reset dữ liệu.
Thêm vào giỏ chưa giữ tồn. Đơn COD mẫu `DEMO-ONLINE-COD` có thời hạn giữ 30 phút;
khi hết hạn, hãy tạo đơn COD mới để thực hành.

## Các luồng thực hành

1. **Online:** BEW đăng nhập khách mới, thêm linh kiện, chọn cửa hàng, nhận tại
   quầy hoặc địa chỉ; thanh toán QR/thẻ mô phỏng thành công hoặc COD. SMW cửa hàng
   đó thấy đơn mới, phân công người phụ trách, xác nhận (trừ tồn/giải phóng Reserved),
   xác nhận đã nhận rồi hoàn tất. Khách và nhân viên được phân công cùng thấy trạng thái.
2. **Tại quầy:** đăng nhập SMA, chọn SKU, nhập khách, lấy báo giá. Thay thông tin sẽ
   yêu cầu báo giá lại. Tạo bill sẽ trừ tồn trong transaction; SMW xác nhận khách đã
   nhận/thu tiền mặt và hoàn tất. Thẻ/QR chỉ là mô phỏng.
3. **Hủy:** khách gửi yêu cầu hoặc quản lý hủy trực tiếp ở SMW. Hủy trả trước trước
   Finished hoàn tồn/hoàn tiền; COD bị chặn từ Received. Đơn hủy không tạo KPI/doanh thu.
4. **Đổi/trả:** SMW chọn đơn hoàn tất, ví dụ `DEMO-FINISHED-003`, tiếp nhận số lượng
   trong 7 ngày lịch. Đi qua kiểm tra → duyệt → thực nhận/kiểm hàng → hoàn tất. Hàng lỗi
   vào Blocked; hàng bán lại vào Available. Đổi hàng giữ tồn SKU thay thế và thu/hoàn
   chênh lệch. Giữ nguyên đơn gốc và liên kết bill thay thế riêng.
5. **Báo cáo:** chọn ngày/tháng/quý/năm ở SMW, xem nguồn đơn và xuất PDF/Excel.
   KPI nhân viên 150 triệu, quản lý 100 triệu/tháng trên bill được gán riêng.
   Hạng BEW tính từ chi tiêu ròng và tự hạ khi hoàn tiền làm giảm chi tiêu.

## SMA trên điện thoại

SMA là App Expo/React Native cho nhân viên. /sma hướng dẫn mở App;
/employee.html chỉ là web kiểm thử cũ. Giữ backend chạy bằng npm start tại SE.
Ở terminal khác:

```powershell
cd SMA
npm ci
npm start
```

SMA tự chọn IP Wi-Fi cho điện thoại. Android Emulator dùng npm run android,
tự chọn 10.0.2.2:4320. Có thể ghi đè EXPO_PUBLIC_SMA_API_URL trong SMA/.env.
Bridge mặc định mở 0.0.0.0:4320 cho điện thoại cùng Wi-Fi. Không đưa thông tin
MySQL vào App. Xem SMA/README.md để chạy và kiểm tra các luồng trên điện thoại.

## Kiểm thử và giới hạn

`npm test` tại thư mục SE chạy kiểm thử cả ba phần. Các bài MySQL tạo CSDL riêng
`v0_store_test_<pid>` và dọn đúng CSDL đó, không dùng dữ liệu `pegasus_bew` để tạo
đơn thử. Tài khoản MySQL chạy test cần quyền tạo/xóa CSDL kiểm thử.

Đã kiểm tra nghiệp vụ/API liên thông, tranh tồn cùng SKU, thanh toán thất bại,
hủy COD/trả trước, đổi/trả, cộng dồn/độc quyền khuyến mãi, hạ hạng, KPI và xuất tệp.
Giao diện web đã kiểm tra đăng nhập, số liệu, biểu mẫu và báo giá. Chưa xác nhận
chạy thực tế trên điện thoại/Expo Go.

BMW và WMW chưa có triển khai trong checkout này. Bài kiểm thử tích hợp cả
năm phân hệ được bỏ qua; không thể thao tác duyệt kho tổng trên một giao diện WMW
chưa có. SMW vẫn gửi/xem/sửa/hủy yêu cầu Pending qua bảng kho chung.

Đơn cũ thiếu giá vốn snapshot sẽ hiển thị “Chưa đủ giá vốn”, không tự đoán lợi nhuận.
Dữ liệu JSON cũ trong `SMW/data` được giữ nhưng không dùng trong chế độ tích hợp.
