import {check} from '../../domain.js';

export class OfflinePricingPolicy {
  constructor(users) { this.users = users; this.cartError = 'Danh sách hàng không hợp lệ'; }

  async prepare(connection, {user, input, profile, lock}) {
    // Keep the staff lock in the same transaction as inventory locks at POS confirmation.
    check(await this.users.isActiveSalesperson(user, connection, lock), 'Nhân viên không được bán hàng', 403);
    return {store: user.store_id, channel: 'offline', customer: profile,
      code: input.promo_code ? String(input.promo_code).trim().toUpperCase() : null,
      manualEligibility: input.eligibility_confirmed === true};
  }
  line(product, quantity) { return {...product, q: quantity}; }
  async promotionContext(connection, prepared) { return prepared; }
  unavailable(product, id) { return 'Tạm hết hàng: ' + (product?.name || id); }
}
