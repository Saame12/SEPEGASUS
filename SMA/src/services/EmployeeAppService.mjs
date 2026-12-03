/** React receives only this small application port: login/logout/load/quote/submit. */
export class EmployeeAppService {
  constructor(api) { this.api = api; }
  async login(email, password) {
    const result = await this.api.request('/login', 'POST', {email, password});
    this.api.setToken(result.token);
  }
  async logout() {
    try { await this.api.request('/logout', 'POST'); } finally { this.api.clearToken(); }
  }
  load() { return this.api.request('/workspace'); }
  quote({cart, form, promoCode}) {
    return this.api.request('/quote', 'POST', {...form, promo_code: promoCode, items: this.items(cart)});
  }
  submit({cart, form, promoCode, expectedTotal}) {
    const {simulation, ...values} = form;
    return this.api.request('/orders', 'POST', {...values, promo_code: promoCode, expected_total: expectedTotal,
      items: this.items(cart), simulation});
  }
  items(cart) { return Object.entries(cart).map(([id, quantity]) => ({product_id: Number(id), quantity})); }
}
