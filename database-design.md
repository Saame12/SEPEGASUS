# Database chung SMW / SMA / BEW

MySQL 8, InnoDB, utf8mb4. BEW sở hữu API và transaction. SMW chuyển tiếp API bằng phiên quản lý; SMA bridge dùng phiên nhân viên. Cả ba truy xuất cùng các bảng, không đồng bộ bằng bản sao JSON.

## Cài đặt và nâng cấp

`BEW/database/schema.sql` là schema khởi tạo. `BEW/backend/migrations.js` bổ sung cột/bảng/index còn thiếu, chạy lại không tạo bản ghi nghiệp vụ trùng. `BEW/scripts/setup-db.js` thực thi schema và migration. Không tự suy đoán giá vốn lịch sử; dòng cũ thiếu snapshot sẽ được báo rõ và không hiển thị lợi nhuận gộp như đã đầy đủ.

## Các nhóm bảng

| Nhóm | Bảng | Mục đích |
| --- | --- | --- |
| Tài khoản | users, sessions | Customer/manager/employee, phạm vi cửa hàng, liên kết staff; mật khẩu scrypt và cookie HttpOnly |
| Danh mục | stores, categories, brands, products | SKU duy nhất, giá bán, giá vốn bình quân đầu vào; quản trị từ BMW/IMW đang phát triển |
| Nhân sự | staff, bm_targets | Nhân sự thuộc cửa hàng và mục tiêu tháng; không tạo/sửa bằng SMW |
| Kho | inventory, inventory_movements | Khoá chính (store_id, product_id), OnHand/Reserved/Blocked; nhật ký người thao tác/lý do |
| Bán hàng | orders, order_items | Đơn Online/Offline chung; đơn gắn một cửa hàng/người phụ trách; snapshot SKU/tên/giá/giá vốn/khuyến mãi |
| Lịch sử | order_history | Trạng thái, actor, thời gian, ghi chú; không xóa đơn khi huỷ |
| Huỷ đơn | service_requests | Yêu cầu cancel duy nhất theo order/type, lý do và kết quả; orders lưu cancel_requested_at/cancelled_at |
| Thanh toán | payment_records | Kết quả mô phỏng, reference duy nhất, cả payment/refund |
| Khuyến mãi | promotions, bm_campaigns | Ưu đãi cửa hàng; dữ liệu doanh nghiệp chỉ đọc. Order giữ JSON snapshot và phân bổ giảm theo dòng |
| KPI | commission_sales | Một bản ghi/order_id khi Finished, snapshot doanh số, nhân sự, cửa hàng và kỳ |

`staff_targets` và các bảng `return_*`, `wm_*`, `replenishments` được giữ tương thích với dữ liệu đã có; không kích hoạt luồng đổi/trả, BMW hoặc IMW trong phạm vi cập nhật này.

```mermaid
erDiagram
  stores ||--o{ inventory : contains
  products ||--o{ inventory : stocked
  stores ||--o{ staff : assigns
  users ||--o{ sessions : authenticates
  users ||--o{ orders : places
  stores ||--o{ orders : handles
  staff ||--o{ orders : responsible
  orders ||--|{ order_items : contains
  products ||--o{ order_items : snapshots
  orders ||--o{ service_requests : cancellation
  orders ||--o{ order_history : audits
  orders ||--o{ payment_records : records
  orders ||--o| commission_sales : recognizes
  staff ||--o{ bm_targets : monthly
```

## Trạng thái và tính toàn vẹn

| Thuộc tính | Giá trị hiện hành |
| --- | --- |
| orders.status | pending → confirmed → received → completed; nhánh cancel_pending → cancelled |
| orders.channel | online hoặc offline |
| orders.payment_status | unpaid / failed / paid / refunded, tách riêng trạng thái đơn |
| orders.stock_state | reserved / deducted / released; NULL chỉ dành cho bản ghi cũ chưa có ledger |
| service_requests.status | pending / approved; rejected chỉ giữ tương thích lịch sử |

Trạng thái cũ processing/ready/shipping vẫn đọc được và có thể chuyển Received; không tạo thêm nghiệp vụ quản lý vận chuyển. Cửa hàng chỉ xác minh giao nhận thủ công.

- Available = quantity − reserved − blocked. Giỏ hàng không giữ tồn. Dòng inventory được khoá `FOR UPDATE` theo thứ tự product_id khi tạo/xác nhận/huỷ đơn; thiếu một SKU thì rollback toàn bộ.
- Online checkout giữ Reserved; Confirmed giải phóng Reserved và giảm OnHand trong cùng transaction. SMA kiểm tra tồn và xác nhận Offline trong một transaction nên không có khoảng hở tồn khả dụng.
- Khi huỷ, khoá orders trước, sau đó yêu cầu và các dòng inventory. Trạng thái terminal và stock_state ngăn hoàn tồn/hoàn tiền hai lần. Payment/refund và history cùng commit với huỷ.
- Khách yêu cầu huỷ chỉ trên đơn của mình; quản lý chỉ xử lý store_id được gán. Employee không thể tạo bill cho cửa hàng khác từ input.
- `unit_cost DECIMAL(18,4)` snapshot lúc Confirmed. `products.average_cost` là dữ liệu đầu vào từ kho tổng hoặc fixture; SMW không tự tính bình quân từ dữ liệu không có phiếu nhập. Lợi nhuận gộp chỉ hiển thị đầy đủ khi đủ snapshot.
- Doanh thu và KPI ghi theo completed_at, giờ nghiệp vụ +07. Giá trị bill sau giảm giá, không VAT/phí giao hàng. Giá trị hoa hồng dựa trên bill Finished; huỷ không tạo commission_sales.
- Silver <25 triệu; Gold từ 25 triệu; Platinum từ 75 triệu; Diamond từ 150 triệu. Chi tiêu hợp lệ tổng hợp đơn completed trừ refund_total; không tự cấp chiết khấu thành viên cố định.

Index bổ sung phục vụ cửa hàng + trạng thái, cửa hàng + ngày hoàn tất, lịch sử khách, dòng đơn, yêu cầu chờ, KPI theo kỳ. Khoá chính/ngoại và unique order code/SKU/session/payment reference bảo vệ liên kết; schema mới có CHECK số lượng và bất biến tồn kho.
