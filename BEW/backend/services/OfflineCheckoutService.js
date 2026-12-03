import {check} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';
import {CustomerProfile} from '../domain/CustomerProfile.js';

export class OfflineCheckoutService {
  constructor({unitOfWork, pricing, orders, inventory, codes, guestPassword}) {
    Object.assign(this, {unitOfWork, pricing, orders, inventory, codes, guestPassword});
  }

  quote(user, input) {
    check(user.role === 'employee', 'Chỉ nhân viên cửa hàng được phép', 403);
    const profile = {...CustomerProfile.parse(input), tier: input.member_tier || ''};
    return this.unitOfWork.transaction(connection => this.pricing.quote('offline', connection, {user, input, profile}));
  }

  create(user, input) {
    check(user.role === 'employee', 'Chỉ nhân viên cửa hàng được phép', 403);
    check(Array.isArray(input.items) && input.items.length > 0 && input.items.length <= 30, 'Danh sách hàng không hợp lệ');
    check(['cash', 'card', 'bank_transfer'].includes(input.payment_method), 'Thanh toán không khả dụng');
    const name = CustomerInput.text(input.customer_name, 120), phone = CustomerInput.phone(input.phone);
    const profile = {...CustomerProfile.parse(input),
      tier: ['Silver', 'Gold', 'Platinum', 'Diamond'].includes(input.member_tier) ? input.member_tier : ''};
    return this.unitOfWork.transaction(async connection => {
      const quote = await this.pricing.quote('offline', connection, {user, input, profile, lock: true});
      check(input.expected_total === undefined || Number(input.expected_total) === quote.total,
        'Giá đã thay đổi. Hãy tải lại báo giá trước khi xác nhận.', 409);
      const guest = await this.orders.guest(connection, this.guestPassword);
      const order = {user, name, phone, code: this.codes.order('POS'), paymentMethod: input.payment_method,
        paymentStatus: input.payment_method === 'cash' ? 'unpaid' : 'paid', total: quote.total};
      const id = await this.orders.createOffline(connection, order, quote, guest);
      for (const line of quote.lines) {
        await this.orders.addLine(connection, id, line, line.q);
        await this.inventory.deduct(connection, {store: user.store_id, product: line.id, quantity: line.q, actor: user.id, code: order.code});
      }
      await this.orders.markDeducted(connection, id);
      await this.inventory.snapshotCosts(connection, id);
      if (order.paymentStatus === 'paid') await this.orders.payment(connection, id, order, this.codes.payment());
      await this.orders.history(connection, id, user.id, 'confirmed', 'Nhân viên tạo và xác nhận bill offline; thanh toán điện tử là mô phỏng');
      return {id, code: order.code, total: quote.total};
    });
  }
}
