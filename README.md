# PEGASUS — SMW, SMA và BEW

Bản cập nhật theo `Project_Report (1).docx`, baseline v0.8, và yêu cầu bổ sung ngày 03/12/2026. Yêu cầu mới về huỷ đơn và bỏ đổi/trả được ưu tiên so với phần đổi/trả trong báo cáo.

## Cài đặt và chạy trên Windows

Node.js 22.13+ và MySQL 8 đang chạy. Các lệnh dưới đây chạy từ thư mục gốc chứa BEW, SMW, SMA; nếu đang ở BEW thì bỏ phần --prefix BEW.

```powershell
npm.cmd --prefix BEW ci
npm.cmd --prefix SMW ci
npm.cmd --prefix SMA ci
```

Tạo BEW/.env với kết nối MySQL của bạn. Database chính là **pegasus_bew**:

```dotenv
PORT=4318
HOST=127.0.0.1
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=MAT_KHAU_MYSQL_CUA_BAN
DB_NAME=pegasus_bew
```

Sau đó tạo bảng và nạp dữ liệu mẫu lần đầu:

```powershell
npm.cmd --prefix BEW run db:setup
npm.cmd --prefix BEW run seed
.\Start-Services.ps1
```

Seed đọc đúng BEW/.env, tạo 2 cửa hàng, 8 SKU, 7 tài khoản và 19 đơn trong một transaction. Nếu đã có dữ liệu, lệnh bỏ qua toàn bộ, không ghi đè mật khẩu hoặc đơn hàng. Không dùng seed để reset dữ liệu.

| Ứng dụng | Địa chỉ |
| --- | --- |
| BEW | http://127.0.0.1:4318 |
| SMW | http://127.0.0.1:4317 |
| SMA bridge | http://127.0.0.1:4320 |
| MySQL | Theo BEW/.env, mặc định cổng 3306 / pegasus_bew |

Start-Services.ps1 tái sử dụng đúng dịch vụ đã chạy, không tự chiếm hoặc đổi cổng BEW 4318. Script không khởi động MySQL riêng, không trỏ sang v0_store_test_8080 và không để lại biến PORT/DB_* trong PowerShell sau khi kết thúc. Start-Demo.ps1 là tên gọi tương thích của cùng script; có thể dùng -Seed để nạp mẫu khi khởi động.

Dừng các process do script tạo:

```powershell
.\Stop-Demo.ps1
```

Các process BEW/SMW có sẵn được tái sử dụng và không bị Stop-Demo.ps1 dừng. Để dừng server tự mở bằng npm start, dùng Ctrl+C tại terminal đã mở server đó. Không chạy thêm một BEW thứ hai trên 4318.

## Tài khoản mẫu

Tất cả tài khoản sau khi seed thành công dùng mật khẩu **Demo@12345**:

| Vai trò | Tài khoản |
| --- | --- |
| Quản lý Quận 1 | manager.q1@v0tech.vn |
| Quản lý Thủ Đức | manager.td@v0tech.vn |
| Nhân viên Quận 1 A | staff.q1@v0tech.vn |
| Nhân viên Quận 1 B | staff.q1b@v0tech.vn |
| Nhân viên Thủ Đức | staff.td@v0tech.vn |
| Khách hàng | nam@example.com hoặc ha@example.com |

Database đã có dữ liệu không tự được bổ sung các tài khoản trên. Để thêm riêng nhân viên mẫu Quận 1 vào database hiện có: tại BEW chạy node scripts/setup-sma-demo.js.

## Mở SMA bằng Expo Go

Máy tính và điện thoại dùng chung Wi-Fi cho phép kết nối giữa thiết bị, hoặc kết nối máy tính vào điểm phát sóng điện thoại. Tìm IPv4 Wi-Fi bằng ipconfig và ghi SMA/.env:

```dotenv
EXPO_PUBLIC_SMA_API_URL=http://IP_WIFI_MAY_TINH:4320
```

Tại thư mục gốc, trước khi chạy dịch vụ:

```powershell
$env:SMA_HOST='0.0.0.0'
.\Start-Services.ps1
cd SMA
$env:REACT_NATIVE_PACKAGER_HOSTNAME='IP_WIFI_MAY_TINH'
npm.cmd start -- --clear --lan --port 8081
```

Thay IP_WIFI_MAY_TINH bằng IP thực tế. Expo Go mở địa chỉ exp://IP_WIFI_MAY_TINH:8081 hoặc quét QR mới. API 4320 khác với cổng Expo 8081/8082. Khi đổi mạng, cập nhật IP trong SMA/.env và khởi động lại Expo; kiểm tra bridge vẫn lắng nghe mạng mới. Nếu bridge đã chạy ở localhost, dừng phiên bridge đó rồi chạy lại với SMA_HOST=0.0.0.0.

Các file .env, node_modules và dữ liệu runtime không được lưu trong Git. Thanh toán/giá vốn mẫu dùng để thực hành đồ án.

## Luồng huỷ hiện hành

1. BEW tạo đơn `pending` (Chờ xác nhận), giữ tồn nguyên tử. Quản lý có thể xác nhận/phân công hoặc huỷ kèm lý do.
2. Xác nhận chuyển `confirmed`, trừ tồn thực tế, giải phóng Reserved và snapshot giá vốn.
3. Sau xác nhận, quản lý không được tự huỷ. Khách gửi yêu cầu hợp lệ sẽ chuyển ngay `cancel_pending` (Chờ huỷ).
4. Trong Chờ huỷ, phân công, thu tiền, thanh toán và chuyển tiếp đơn đều bị khoá. Quản lý chỉ có **Xác nhận yêu cầu huỷ**, không có từ chối hay bước “chấp nhận rồi hoàn tất”.
5. Một lần xác nhận chuyển `cancelled`, hoàn tồn/giải phóng giữ chỗ và ghi nhận hoàn tiền mô phỏng nếu đã thanh toán. Gửi lặp bị chặn.
6. Giữ điều kiện trong báo cáo: COD không yêu cầu huỷ từ Received; trả trước có thể yêu cầu trước Finished, kể cả Received. Đơn Finished không được huỷ.

Luồng bán bình thường: Chờ xác nhận → Đã xác nhận → Đã nhận hàng → Hoàn tất. Với SMA, nhân viên tạo/xác nhận đơn Offline tại quầy; quản lý ghi nhận Received/Finished. Chỉ Finished mới tạo doanh thu và KPI. COD thu tiền sau Received, trước Finished.

## Phạm vi giao diện

- SMW dùng backend MySQL chung với BEW và SMA. Mặc định không đọc `SMW/data/store.json` nữa. File JSON, giao diện cũ và `legacy-server.mjs` được giữ để hồi quy/bảo toàn lịch sử, không phải cổng vận hành hiện hành.
- Đã bỏ đổi/trả khỏi SMW. API tiếp nhận đổi/trả trả 410; hồ sơ lịch sử không bị xoá.
- SMW có lọc Online/Offline/trạng thái, hàng đợi Chờ huỷ, tồn thực tế/giữ chỗ/bị khoá/khả dụng, KPI tiền, khuyến mãi theo SKU/đối tượng/hạng/cộng dồn, báo cáo và xuất PDF/Excel/CSV.
- SMA hiển thị đơn được phân công, tồn và KPI cá nhân; lấy báo giá trên backend chung, so sánh tổng tiền khi tạo bill.
- BEW hiển thị Chờ huỷ/Đã huỷ, lịch sử đơn, hạng thành viên và báo giá dùng chung.
- Luồng bổ sung/cấp hàng liên quan IMW; tạo tài khoản, điều chuyển, giao KPI và quản trị chuỗi liên quan BMW hiển thị **PEGASUS đang phát triển**. API thao tác tương ứng trả 501. Dữ liệu danh mục/nhân sự/ưu đãi doanh nghiệp mẫu vẫn đọc được để chạy ba ứng dụng.

## Dùng MySQL của bạn

Tại `BEW`, sao chép `.env.example` thành `.env`, điền kết nối database rồi chạy `npm.cmd run db:setup` và `npm.cmd start`. Setup chỉ tạo/nâng cấp schema, không tự thêm tài khoản mẫu. Khởi động SMW bằng `npm.cmd start` tại `SMW`; khởi động bridge bằng `npm.cmd run bridge` tại `SMA`.

Chi tiết bảng, quan hệ và transaction: [thiết kế database](database-design.md). Kết quả kiểm thử: [biên bản kiểm tra](verification.md).

Nếu dùng database riêng và thiếu tài khoản `staff.q1@v0tech.vn`, tại BEW chạy `node scripts/setup-sma-demo.js` để bổ sung tài khoản mẫu này với mật khẩu `Demo@12345` cho cửa hàng ID 1. Lệnh chạy riêng theo yêu cầu, không chạy tự động khi server khởi động, không ghi đè tài khoản đã tồn tại.
