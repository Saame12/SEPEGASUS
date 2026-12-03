# PEGASUS — SMW, SMA và BEW

Bản cập nhật theo `Project_Report (1).docx`, baseline v0.8, và yêu cầu bổ sung ngày 03/12/2026. Yêu cầu mới về huỷ đơn và bỏ đổi/trả được ưu tiên so với phần đổi/trả trong báo cáo.

## Chạy thử nhanh trên Windows

Yêu cầu Node.js 22.13+ và MySQL Server 8.0 tại vị trí cài đặt mặc định. Sau khi clone repository, cài dependencies tại thư mục gốc:

```powershell
npm.cmd --prefix BEW ci
npm.cmd --prefix SMW ci
npm.cmd --prefix SMA ci
```

Các tệp `.env`, database cá nhân, `node_modules` và dữ liệu runtime không được lưu trong Git. Dùng các tệp `.env.example` khi cấu hình môi trường riêng.

Trong PowerShell, tại thư mục gốc dự án (chứa `BEW`, `SMA` và `SMW`):

```powershell
./Start-Demo.ps1
```

Script chạy các process ẩn, ghi log tại `.runtime`, dùng instance MySQL riêng ở `127.0.0.1:43306`, dữ liệu ở `../.mysql-demo/data`, schema `v0_store_test_8080`. Không sử dụng MySQL đang chạy trên cổng 3306. Dữ liệu mẫu được giữ qua các lần khởi động; seed không chèn lại vào database đã có dữ liệu.

| Ứng dụng | Địa chỉ mặc định |
| --- | --- |
| SMW | http://127.0.0.1:4319 |
| BEW | http://127.0.0.1:4318 |
| SMA bridge | http://127.0.0.1:4320 |

SMW demo dùng 4319 vì 4317 có thể đang chạy bản cũ. Chạy SMW riêng bằng `npm.cmd start` vẫn dùng 4317; cần dừng phiên cũ trước khi khởi động lại. Có thể truyền `-SmwPort`, `-BewPort`, `-SmaPort`, `-DatabasePort` cho script demo.

Tất cả tài khoản mẫu dùng mật khẩu **Demo@12345**:

| Vai trò | Tài khoản |
| --- | --- |
| Quản lý Quận 1 | manager.q1@v0tech.vn |
| Quản lý Thủ Đức | manager.td@v0tech.vn |
| Nhân viên SMA Quận 1 | staff.q1@v0tech.vn |
| Nhân viên SMA Thủ Đức | staff.td@v0tech.vn |
| Khách hàng | nam@example.com hoặc ha@example.com |

Đây là tài khoản và giá vốn giả lập để kiểm thử; không dùng cho triển khai thực tế. Phiên demo giới hạn loopback. Dừng các process do script tạo:

```powershell
./Stop-Demo.ps1
```

## Mở SMA bằng Expo

```powershell
cd SMA
$env:EXPO_PUBLIC_SMA_API_URL='http://10.0.2.2:4320'
npm.cmd start
```

Địa chỉ trên dùng cho Android emulator. Với điện thoại thật, đặt URL thành IP LAN của máy, chạy bridge với `SMA_HOST=0.0.0.0`, và dùng cùng mạng Wi-Fi. Mặc định bridge chỉ lắng nghe loopback. Không nhập thông tin thẻ thật; thanh toán điện tử là mô phỏng.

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
