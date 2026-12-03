import {check, integer} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class StoreService {
  constructor({stores, inventory, unitOfWork}) { Object.assign(this, {stores, inventory, unitOfWork}); }
  async data(user) {
    const store = user.store_id;
    return {store: await this.stores.find(store), staff: await this.stores.staff(store), inventory: await this.stores.inventory(store),
      promotions: await this.stores.promotions(store), replenishments: await this.stores.replenishments(store), movements: await this.stores.movements(store)};
  }
  async adjustInventory(user, input) {
    const product = integer(input.product_id), quantity = integer(input.quantity, 0, 100000), note = CustomerInput.text(input.note);
    await this.unitOfWork.transaction(async db => {
      const item = await this.stores.lockInventory(db, user.store_id, product);
      check(item, 'Không tìm thấy tồn kho', 404);
      check(quantity >= item.reserved + item.blocked, 'Tồn thực tế thấp hơn tồn đang giữ hoặc bị khóa', 409);
      await this.stores.setQuantity(db, user.store_id, product, quantity);
      await this.inventory.movement(db, user.store_id, product, user.id, quantity - item.quantity, note);
    });
    return {ok: true};
  }
  async saveStaff(user, input) {
    const kind = input.kind || 'sales', target = integer(input.monthly_target || 10, 1, 1000000);
    check(['sales', 'manager', 'warehouse'].includes(kind), 'Loại nhân viên không hợp lệ');
    const values = [CustomerInput.text(input.name, 120), CustomerInput.text(input.email, 160), CustomerInput.phone(input.phone),
      CustomerInput.text(input.position, 80), 5, input.active === false ? 0 : 1, kind, target];
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email), 'Email không hợp lệ');
    const result = await this.stores.saveStaff(user.store_id, input.id ? integer(input.id) : null, values);
    if (input.id) check(result.affectedRows, 'Không tìm thấy nhân viên', 404);
    return {ok: true};
  }
}
