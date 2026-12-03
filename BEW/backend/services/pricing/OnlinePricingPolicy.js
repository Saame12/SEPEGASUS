import {check, tier} from '../../domain.js';

/** PricingPolicy: prepare(connection, context), line(product, quantity), unavailable(product, id). */
export class OnlinePricingPolicy {
  constructor(users) { this.users = users; this.cartError = 'Giỏ hàng không hợp lệ'; }

  async prepare(connection, {user, store, input}) {
    const code = input.promo_code == null || input.promo_code === '' ? null : String(input.promo_code).trim().toUpperCase();
    check(!code || code.length <= 40, 'Mã ưu đãi không hợp lệ');
    return {store, channel: 'online', customer: user, code};
  }
  async promotionContext(connection, prepared) {
    const spend = await this.users.completedSpend(prepared.customer.id, connection);
    return {...prepared, customer: {...prepared.customer, tier: tier(spend)}};
  }
  line(product, quantity) { return {...product, qty: quantity}; }
  unavailable(product, id) { return 'Tạm hết hàng tại cửa hàng đã chọn: ' + (product?.name || id); }
}
