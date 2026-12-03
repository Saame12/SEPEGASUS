import {check, integer} from '../domain.js';

export class PaymentSimulationService {
  constructor({unitOfWork, orders, reservations, audit, reference}) { Object.assign(this, {unitOfWork, orders, reservations, audit, reference}); }
  simulate(user, orderId, outcome) {
    check(user.role === 'customer', 'Chỉ khách hàng được phép', 403);
    const id = integer(orderId);
    check(['success', 'failure'].includes(outcome), 'Kết quả mô phỏng không hợp lệ');
    return this.unitOfWork.transaction(async db => {
      const order = await this.orders.customerOrder(db, id, user.id);
      check(order, 'Không tìm thấy đơn', 404);
      check(order.payment_method !== 'cash', 'COD không dùng mô phỏng trả trước');
      check(order.status === 'pending' && ['unpaid', 'failed'].includes(order.payment_status), 'Đơn không còn chờ thanh toán', 409);
      if (order.stock_state) await this.reservations.change(db, order, outcome === 'success' ? 'reserved' : 'released');
      const reference = this.reference();
      await this.orders.payment(db, order, user.id, outcome, reference);
      const paymentStatus = outcome === 'success' ? 'paid' : 'failed';
      await this.orders.paymentStatus(db, id, paymentStatus);
      await this.audit.history(db, id, user.id, order.status,
        outcome === 'success' ? 'Thanh toán mô phỏng thành công (không thu tiền thật)' : 'Thanh toán mô phỏng thất bại, chưa thu tiền');
      return {ok: true, reference, payment_status: paymentStatus};
    });
  }
}
