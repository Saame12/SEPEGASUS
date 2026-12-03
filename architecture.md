# Kiến trúc OOP và SOLID — BEW, SMA, SMW

## Phân tầng

Luồng xử lý chính đi theo `View → Controller → Service → Repository/Adapter`.
Controller đọc HTTP, gọi nghiệp vụ và trả phản hồi. Service quyết định nghiệp
vụ; Repository giữ SQL. Adapter chịu trách nhiệm giao tiếp MySQL, HTTP hoặc
bộ nhớ. Các dependency được truyền qua constructor; không dùng service locator
hay một lớp cha chung chứa mọi chức năng.

```mermaid
flowchart LR
    BEW[BEW Web] --> HTTP[Controller BEW]
    SMW[SMW Web] --> Proxy[SmwProxyApplication]
    Proxy --> HTTP
    SMA[SMA React Native] --> App[EmployeeAppService]
    App --> Bridge[BridgeController]
    Bridge --> Gateway[EmployeeGateway]
    Gateway --> HTTP
    HTTP --> Services[Service nghiệp vụ]
    Services --> Repos[Repository]
    Repos --> DB[MySqlDatabase / MySQL]
```

## Cấu trúc thư mục

```text
BEW/
  server.js                    # Ghép middleware, controller, route và khởi động
  http/BrowserApiClient.js     # Adapter HTTP của website
  backend/
    composition.js             # Chọn concrete dependency và dựng các đối tượng
    contracts.js               # Các port được mô tả bằng JSDoc
    domain/                    # OrderCart, CustomerInput, CustomerProfile
    http/                      # Auth/Account/Catalog/Checkout/Order/Store/...Controller
    services/                  # Nghiệp vụ tài khoản, giá, đơn, kho cửa hàng, báo cáo
      pricing/                 # OnlinePricingPolicy, OfflinePricingPolicy
    repositories/              # Truy vấn/ghi dữ liệu theo aggregate nghiệp vụ
    infrastructure/            # MySqlDatabase: query và transaction
SMA/
  src/
    App.jsx                    # React Native View, navigation và UI state
    services/EmployeeAppService.mjs
    infrastructure/SmaApiClient.mjs
    data.mjs                   # Factory giữ API mà View đang sử dụng
  server/
    bridge-core.mjs            # Composition root của bridge
    domain/BridgeError.mjs
    http/BridgeController.mjs
    services/                  # Session, workspace và nghiệp vụ tạo bill
    infrastructure/            # EmployeeGateway, MemorySessionStore
SMW/
  app.js                       # View và tương tác giao diện
  StoreApiClient.mjs           # Adapter HTTP của website quản lý
  shared-server.mjs            # Composition root của proxy
  server/
    ProxyRoutePolicy.mjs       # Kiểm tra Origin và ánh xạ đường dẫn
    SmwProxyApplication.mjs    # Điều phối policy và transport
    NodeHttpProxy.mjs          # Streaming request/response sang BEW
```

## Các lớp nghiệp vụ chính

| Nhóm | Trách nhiệm |
| --- | --- |
| AuthService / SessionService / AccountService | Đăng nhập, phạm vi phiên, hồ sơ và đổi mật khẩu |
| OrderPricingService | Gộp SKU, khóa tồn theo thứ tự ổn định, báo giá qua policy và promotion port |
| OnlinePricingPolicy / OfflinePricingPolicy | Điều kiện theo kênh: hạng khách online hoặc nhân viên/điều kiện đối chiếu tại quầy |
| OnlineCheckoutService / OfflineCheckoutService | Tạo đơn online giữ tồn hoặc bill offline trừ tồn trong một transaction |
| ManagerOrderService / CustomerOrderService | Gán nhân viên, trạng thái, yêu cầu hủy và xử lý hủy theo điều kiện |
| OrderStockService | Điều phối giữ/trừ/hoàn tồn và snapshot giá vốn |
| PaymentSimulationService | Ghi kết quả thanh toán mô phỏng, giữ/giải phóng tồn theo kết quả |
| StoreService / PromotionService / StoreReportService | Dữ liệu cửa hàng, khuyến mãi và báo cáo |
| StaffAdministrationService / EmployeeDataService | Cấp tài khoản, mục tiêu và dữ liệu đúng nhân viên/cửa hàng |

## Áp dụng SOLID

### S — Single Responsibility

`AuthController` không chạy SQL; `AuthService` không đọc cookie; `UserRepository`
không xử lý HTTP. `MySqlDatabase` quản lý connection/transaction, còn các service
quyết định thao tác nào phải nằm trong cùng transaction.
Ở SMA, React Native chỉ làm việc qua `EmployeeAppService`; `SmaApiClient` quản
lý fetch/token/timeout. Bridge tách phiên đăng nhập, workspace và tạo bill.
Ở SMW, policy đường dẫn và kiểm tra Origin được tách khỏi transport streaming.

### O — Open/Closed

`OrderPricingService` nhận một registry `policies`. Để thêm kênh báo giá, cung
cấp policy mới và đăng ký tại `composition.js`; không thêm nhánh if/switch vào
thuật toán gộp SKU, kiểm tra tồn hoặc tính tổng tiền. Các kênh hiện có vẫn giữ
quy tắc riêng và cùng dùng bộ máy khuyến mãi của dự án.

### L — Liskov Substitution

Các policy thực hiện cùng port: `prepare`, `promotionContext`, `line`,
`unavailable`, `cartError`. Policy phải trả context chứa cửa hàng/kênh/khách,
và dòng hàng có số lượng mà bộ máy khuyến mãi chấp nhận (`qty` hoặc `q`, giữ
tương thích dữ liệu hiện hành). Không được tự ghi đơn hoặc thay đổi transaction.
Kiểm thử dùng một policy kênh mới với cùng `OrderPricingService` mà không sửa
service. Repository và transport giả cũng được thay vào service để kiểm tra
quyền, báo giá, rollback và lỗi HTTP.

### I — Interface Segregation

Constructor nhận các port cần dùng: `InventoryReader.findForPricing`,
`DiscountCalculator.calculate`, `UnitOfWork.transaction`; không yêu cầu View
hay nghiệp vụ phụ thuộc toàn bộ Express app hoặc MySQL pool. App chỉ dùng
`login/logout/load/quote/submit`. Proxy chỉ dùng `accepts/resolve/forward`.
Port được mô tả bằng JSDoc/duck typing, không giả lập interface bằng lớp cha
có phương thức rỗng. Đây là JavaScript, không phải cam kết kiểm tra kiểu TypeScript.

### D — Dependency Inversion

Service nhận repository, unit of work, gateway, đồng hồ và bộ sinh mã qua
constructor. Các file service không tự tạo pool MySQL hay gọi fetch trực tiếp.
`BEW/backend/composition.js`, `SMA/server/bridge-core.mjs`, `SMA/src/data.mjs`
và `SMW/shared-server.mjs` là các điểm ghép đối tượng cụ thể.
Nhờ vậy có thể kiểm thử nghiệp vụ không cần mở HTTP hoặc MySQL.

## Transaction và tương thích

- Tạo đơn vẫn đặt kiểm tra giá, khóa tồn, ghi đơn/dòng hàng và cập nhật tồn trong
  cùng một connection. Đổi thứ tự khóa SKU không phụ thuộc thứ tự giỏ gửi lên.
- Xử lý trạng thái/hủy vẫn kiểm tra phạm vi cửa hàng và chạy trong transaction;
  lỗi dẫn đến rollback rồi trả connection về pool.
- Session cookie vẫn tách `customer`, `employee`, `manager`; token bridge chỉ
  lưu trong bộ nhớ. Nhân viên đã ngừng hoạt động không được dùng phiên cũ.
- Giữ các URL, cổng, payload và schema MySQL hiện hành; không tạo database mới
  cho ứng dụng và không seed lại dữ liệu của người dùng khi refactor.
- `online-pricing.js`, `offline-pricing.js`, `academic-api.js` và `data.mjs` là
  các facade tương thích nhỏ, gọi triển khai hiện hành; không chứa một bản ứng
  dụng cũ chạy song song. Các module đổi/trả, khuyến mãi, KPI và yêu cầu kho hiện
  có tiếp tục được dùng qua các adapter/facade này.
- Các hàm tính toán thuần, biểu mẫu/render và React component giữ dạng hàm khi
  không cần vòng đời đối tượng. OOP không yêu cầu chuyển mọi hàm thành class.

## Kiểm chứng

Chạy `npm test` tại gốc. Test MySQL dùng database tạm `v0_store_test_<pid>`;
không tạo đơn thử trên database nghiệp vụ. Test mới kiểm tra commit/rollback,
khóa và gộp SKU, thay policy/gateway/transport, trạng thái phiên, quyền theo vai
trò và chặn tạo đơn khi báo giá đã thay đổi. Các luồng liên thông và export báo
cáo tiếp tục được kiểm tra bằng API thật.

Xem [instruction.md](instruction.md) để cài đặt và chạy ba kênh.
