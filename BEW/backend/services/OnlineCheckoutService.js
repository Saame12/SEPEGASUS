import {check, integer} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class OnlineCheckoutService {
  constructor({unitOfWork, pricing, orders, inventory, codes, reservationMinutes}) {
    Object.assign(this, {unitOfWork, pricing, orders, inventory, codes, reservationMinutes});
  }

  quote(user, input) {
    check(user.role === 'customer', 'Cần đăng nhập tài khoản khách hàng', 403);
    const store = integer(input.store_id);
    return this.unitOfWork.transaction(connection => this.pricing.quote('online', connection, {user, store, input}));
  }

  create(user, input) {
    check(user.role === 'customer', 'Dùng tài khoản khách hàng để đặt hàng', 403);
    const store = integer(input.store_id);
    check(input.expected_customer_id === undefined || Number(input.expected_customer_id) === user.id,
      'Tài khoản khách hàng đã thay đổi. Vui lòng mở lại bước đặt hàng.', 409);
    check(['pickup', 'delivery'].includes(input.fulfillment), 'Hình thức nhận không hợp lệ');
    check(['cash', 'bank_transfer', 'card'].includes(input.payment_method), 'Thanh toán không khả dụng');
    const order = {user, store, name: CustomerInput.text(input.customer_name, 120), phone: CustomerInput.phone(input.phone),
      address: input.fulfillment === 'delivery' ? CustomerInput.text(input.address) : '',
      fulfillment: input.fulfillment, paymentMethod: input.payment_method};
    return this.unitOfWork.transaction(async connection => {
      check(await this.orders.storeExists(connection, store), 'Cửa hàng không tồn tại', 404);
      const quote = await this.pricing.quote('online', connection, {user, store, input, lock: true});
      check(input.expected_total === undefined || Number(input.expected_total) === quote.total,
        'Tổng tiền đã thay đổi. Hãy tải lại báo giá trước khi đặt hàng.', 409);
      order.code = this.codes.order('DH');
      const id = await this.orders.createOnline(connection, order, quote, this.reservationMinutes);
      for (const line of quote.lines) {
        await this.orders.addLine(connection, id, line, line.qty);
        await this.inventory.reserve(connection, {store, product: line.id, quantity: line.qty, actor: user.id, code: order.code});
      }
      await this.orders.history(connection, id, user.id, 'pending', 'Khách đặt đơn; đã giữ tồn kho');
      return {id, code: order.code, total: quote.total};
    });
  }
}
