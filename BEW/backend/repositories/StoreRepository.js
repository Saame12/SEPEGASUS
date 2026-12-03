export class StoreRepository {
  constructor(database) { this.database = database; }
  async find(id) { return (await this.database.rows('SELECT * FROM stores WHERE id=?', [id]))[0]; }
  staff(store) { return this.database.rows('SELECT * FROM staff WHERE store_id=?', [store]); }
  inventory(store) {
    return this.database.rows('SELECT i.quantity-i.reserved-i.blocked AS quantity,i.quantity AS on_hand,i.reserved,i.blocked,i.product_id,i.minimum,p.name,p.sku FROM inventory i JOIN products p ON p.id=i.product_id WHERE i.store_id=?', [store]);
  }
  promotions(store) { return this.database.rows('SELECT * FROM promotions WHERE store_id=? OR store_id IS NULL', [store]); }
  replenishments(store) { return this.database.rows('SELECT r.*,p.name FROM replenishments r JOIN products p ON p.id=r.product_id WHERE store_id=? ORDER BY r.id DESC', [store]); }
  movements(store) { return this.database.rows('SELECT m.*,p.name,u.name actor FROM inventory_movements m JOIN products p ON p.id=m.product_id JOIN users u ON u.id=m.actor_id WHERE m.store_id=? ORDER BY m.id DESC LIMIT 100', [store]); }
  async lockInventory(db, store, product) { return (await this.database.rows('SELECT * FROM inventory WHERE store_id=? AND product_id=? FOR UPDATE', [store, product], db))[0]; }
  setQuantity(db, store, product, quantity) { return this.database.rows('UPDATE inventory SET quantity=? WHERE store_id=? AND product_id=?', [quantity, store, product], db); }
  async saveStaff(store, id, values) {
    if (id) return this.database.rows('UPDATE staff SET name=?,email=?,phone=?,position=?,commission_rate=?,active=?,kind=?,monthly_target=? WHERE id=? AND store_id=?', [...values, id, store]);
    return this.database.rows('INSERT INTO staff(name,email,phone,position,commission_rate,active,kind,monthly_target,store_id) VALUES(?,?,?,?,?,?,?,?,?)', [...values, store]);
  }
}
