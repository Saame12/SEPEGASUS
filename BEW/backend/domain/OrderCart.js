import {check, integer} from '../domain.js';

export class OrderCart {
  constructor(items, message) {
    check(Array.isArray(items) && items.length > 0 && items.length <= 30, message);
    const merged = new Map();
    for (const item of items) {
      const id = integer(item.product_id);
      const quantity = integer(item.quantity, 1, 100);
      merged.set(id, (merged.get(id) || 0) + quantity);
    }
    this.items = [...merged].sort((a, b) => a[0] - b[0]).map(([id, quantity]) => ({id, quantity: integer(quantity, 1, 100)}));
  }
}
