# Kết quả kiểm tra ngày 03/12/2026

## Luồng huỷ và dữ liệu liên thông

Đã chạy MySQL 8.0.46 tại 127.0.0.1:43306 trong instance tách biệt, không dùng database người dùng trên cổng 3306. Test tích hợp tạo schema `v0_store_test_<PID>` rồi xoá chính schema đó sau khi hoàn tất; database demo `v0_store_test_8080` được giữ.

BEW: `node --test tests/*.test.js` — 22/22 đạt, không skip. Các test tích hợp chạy thật backend BEW, SMW proxy và SMA bridge:

- Quản lý huỷ đơn trước xác nhận; giải phóng Reserved; gửi lại không hoàn tồn lần hai.
- Chặn quản lý tự huỷ sau xác nhận; khách gửi yêu cầu chuyển ngay cancel_pending.
- Khoá phân công, thu tiền, chuyển tiếp khi Chờ huỷ; quản lý khác cửa hàng bị chặn.
- Một lần xác nhận huỷ hoàn tồn và ghi refund duy nhất; không tạo doanh thu/hoa hồng.
- Trả trước ở Received vẫn yêu cầu huỷ được; COD ở Received và đơn Finished bị chặn.
- Hai giao dịch đồng thời mua một sản phẩm cuối: một thành công, một bị từ chối; tồn không âm.
- SMA lấy báo giá chung, từ chối thanh toán thất bại/tổng tiền cũ, bill Offline xuất hiện tại SMW và ngược lại.
- Giá vốn không đổi sau khi giá danh mục thay đổi; không trừ tồn lần hai khi Finished; KPI chỉ xuất hiện sau Finished.
- Khuyến mãi lưu trường học/hạng/SKU/cộng dồn; điều kiện không phù hợp bị từ chối.
- BMW/IMW trả thông báo “PEGASUS đang phát triển”; tiếp nhận đổi/trả trả 410.
- PDF/Excel/CSV xuất được; setup/migration chạy lại giữ nguyên số đơn.

Hai file `integration.legacy.js` và `shared-workflow.legacy.js` lưu lại các kỳ vọng cũ (đổi/trả, BMW/IMW, huỷ hai bước), không nằm trong bộ test hiện hành. `workflow-v08.test.js` thay thế kiểm thử liên thông theo phạm vi mới.

## Kiểm tra hồi quy

- SMW: `node --test tests/*.test.mjs` — 17/17 đạt. Các test này kiểm tra mô hình/báo cáo cũ qua `legacy-server.mjs`, không phải xác minh cổng vận hành JSON còn được dùng. Cổng SMW mặc định đã chuyển sang shared-server.
- SMA: `node --test` — 2/2 đạt; dữ liệu fixture độc lập.
- SMA: `npx expo export --platform android --output-dir .runtime/export` — build bundle Android thành công, 607 modules và 4 assets, không có lỗi JSX.

## Kiểm tra giao diện

Đã mở trình duyệt và kiểm tra SMW mới, BEW đăng nhập/hồ sơ/đơn hàng và placeholder IMW. Thử trực tiếp khách hàng mẫu gửi yêu cầu huỷ trên BEW → SMW hiển thị Chờ huỷ với một nút xác nhận → quản lý xác nhận → cả BEW và SMW hiển thị Đã huỷ. Đã sửa thứ tự stylesheet và bố cục responsive phát hiện khi xem thử.

Chưa chạy thao tác cảm ứng SMA trên điện thoại hoặc Android emulator. Phần SMA đã được xác minh bằng build Android, kiểm thử miền nghiệp vụ và kiểm thử bridge/API với MySQL thật. Tương tác với BMW/IMW nằm ngoài phạm vi và đang hiển thị placeholder theo yêu cầu.

## Chạy lại kiểm thử tích hợp

Sau khi instance demo đang chạy, tại BEW:

```powershell
$env:DB_HOST='127.0.0.1'
$env:DB_PORT='43306'
$env:DB_USER='root'
$env:DB_PASSWORD=''
node --test tests/*.test.js
```

Không trỏ lệnh test tích hợp vào database sản xuất. Tên schema test bị ràng buộc trong fixture; test không dùng dữ liệu SMW/data/store.json.

Đã kiểm tra Start-Demo.ps1/Stop-Demo.ps1: khởi động MySQL + BEW + SMW + SMA bridge, health API trả ok, SMW trả HTTP 200, dừng đúng process và giữ dữ liệu. Server cũ trên cổng 4317 và Expo có sẵn không bị dừng; cần khởi động lại server cũ để dùng mã nguồn SMW mới.


## Khôi phục phong cách giao diện SMW

Đã đưa cổng quản lý hiện hành về bố cục SMW ban đầu: sidebar xanh đậm/vàng, thẻ cửa hàng và tài khoản, tổng quan có biểu đồ và hàng đợi, khuyến mãi dạng thẻ. Database và API nghiệp vụ vẫn dùng chung. Đã kiểm tra trình duyệt ở desktop và màn hình 390px: đăng nhập, chuyển kỳ, bộ lọc tồn kho/khuyến mãi, báo cáo và xác nhận yêu cầu huỷ một bước. Bộ hồi quy BEW/liên thông vẫn đạt 22/22. Preview dùng cổng 44191–44193 và database demo riêng; không dừng các dịch vụ đang chạy của người dùng.


Đã khôi phục bốn biểu đồ đường Quý 1–4 trong Tổng quan khi chọn Quý/Năm; trang Báo cáo dùng cùng biểu đồ. Kiểm tra trình duyệt: đủ bốn quý, đổi quý đánh dấu đúng, đổi năm 2026 sang 2025 tải đúng dữ liệu; năm không có doanh thu vẫn giữ đủ biểu đồ và ba mốc tháng/quý. Bộ chọn ngày/quý/năm đã hoạt động lại.


SMA: đã ẩn ô máy chủ và dòng URL trên đăng nhập; URL chỉ đọc từ .env. Kiểm tra bundle Metro HTTP 200 có URL đúng và không còn state/ô nhập máy chủ. Trong database pegasus_bew đang dùng, staff.q1@v0tech.vn chưa tồn tại; đã bổ sung bằng scripts/setup-sma-demo.js, chạy lại không tạo trùng. Kiểm thử qua bridge Wi-Fi: mật khẩu sai trả 401, mật khẩu mẫu đúng trả 200 và workspace trả 200, đúng cửa hàng Quận 1. Hai kiểm thử SMA và kiểm tra cú pháp JSX đạt. Bridge và Expo chạy nền để tiếp tục thử trên điện thoại.
