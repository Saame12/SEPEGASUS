import {BridgeError} from '../domain/BridgeError.mjs';

export class CounterSaleService {
  constructor(gateway) { this.gateway = gateway; }
  payload({customer_name, phone, payment_method, items, promo_code, dob, gender, occupation, school, member_tier, eligibility_confirmed, expected_total}) {
    return {customer_name, phone, payment_method, items, promo_code, dob, gender, occupation, school, member_tier, eligibility_confirmed, expected_total};
  }
  quote(cookie, input) { return this.gateway.quote(cookie, this.payload(input)); }
  create(cookie, input) {
    if (input.payment_method !== 'cash' && input.simulation !== 'success') throw new BridgeError(400, 'Cần mô phỏng thanh toán thành công.');
    return this.gateway.createOrder(cookie, this.payload(input));
  }
}
