import {check, integer} from '../domain.js';
import {canCancelOrder} from '../rules.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class CustomerOrderService {
  constructor({unitOfWork, orders, audit}) { Object.assign(this, {unitOfWork, orders, audit}); }
  requestCancellation(user, orderId, input) {
    const id = integer(orderId), reason = CustomerInput.text(input.reason);
    check(input.type === 'cancel', 'Vui lòng mang hàng tới cửa hàng xử lý đơn để tiếp nhận trả hàng');
    return this.unitOfWork.transaction(async db => {
      const order = await this.orders.customerOrder(db, id, user.id);
      check(order && user.role === 'customer', 'Không tìm thấy đơn', 404);
      check(canCancelOrder(order), 'Chỉ yêu cầu hủy trước Hoàn tất; COD phải chưa ghi nhận thanh toán', 409);
      await this.orders.createCancellation(db, id, reason);
      await this.audit.history(db, id, user.id, order.status, 'Khách yêu cầu hủy');
      return {ok: true, status: order.status, request_status: 'pending'};
    });
  }
}
