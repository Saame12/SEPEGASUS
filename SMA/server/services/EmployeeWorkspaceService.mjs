import {BridgeError} from '../domain/BridgeError.mjs';

export class EmployeeWorkspaceService {
  constructor(gateway) { this.gateway = gateway; }
  async load(cookie) {
    const value = await this.gateway.employee(cookie);
    if (!Number.isSafeInteger(value.store?.id)) throw new BridgeError(403, 'Nhân viên chưa được phân công cửa hàng.');
    const catalog = await this.gateway.catalog(cookie, value.store.id);
    const products = (catalog.products || []).map(({id, sku, name, category, brand, price, quantity, specs}) => ({id, sku, name, category, brand, price, quantity, specs}));
    const orders = (value.orders || []).map(({id, code, customer_name, total, status, channel, payment_method, payment_status, created_at, items}) => ({
      id, code, customer_name, total, status, channel, payment_method, payment_status, created_at,
      items: (items || []).map(({name, quantity, price}) => ({name, quantity, price}))
    }));
    return {staff: value.staff, store: value.store, commission: value.commission, products, orders,
      promotions: (catalog.promotions || []).filter(p => !p.channel || p.channel === 'all' || p.channel === 'offline')};
  }
}
