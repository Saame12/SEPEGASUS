export class InventoryRepository {
  constructor(database) { this.database = database; }

  async findForPricing(connection, store, productId, lock) {
    return (await this.database.rows(`SELECT p.*,i.quantity-i.reserved-i.blocked AS quantity
      FROM products p JOIN inventory i ON i.product_id=p.id WHERE p.id=? AND i.store_id=? AND p.active=1${lock ? ' FOR UPDATE' : ''}`,
    [productId, store], connection))[0];
  }

  async reserve(connection, {store, product, quantity, actor, code}) {
    await this.database.rows('UPDATE inventory SET reserved=reserved+? WHERE store_id=? AND product_id=?', [quantity, store, product], connection);
    await this.movement(connection, store, product, actor, 0, 'Giữ ' + quantity + ' sản phẩm cho ' + code);
  }

  async deduct(connection, {store, product, quantity, actor, code}) {
    await this.database.rows('UPDATE inventory SET quantity=quantity-? WHERE store_id=? AND product_id=?', [quantity, store, product], connection);
    await this.movement(connection, store, product, actor, -quantity, 'Giữ hàng bill ' + code);
  }

  movement(connection, store, product, actor, delta, note) {
    return this.database.rows('INSERT INTO inventory_movements(store_id,product_id,actor_id,delta,note) VALUES(?,?,?,?,?)',
      [store, product, actor, delta, note], connection);
  }

  snapshotCosts(connection, orderId) {
    return this.database.rows(`UPDATE order_items l LEFT JOIN wm_inventory w ON w.product_id=l.product_id
      SET l.cost_snapshot=w.average_cost WHERE l.order_id=? AND l.cost_snapshot IS NULL`, [orderId], connection);
  }

  async restoreLegacyOrder(connection, order, actor) {
    const lines = await this.database.rows('SELECT * FROM order_items WHERE order_id=? ORDER BY product_id', [order.id], connection);
    for (const line of lines) {
      await this.database.rows('UPDATE inventory SET quantity=quantity+? WHERE store_id=? AND product_id=?',
        [line.quantity, order.store_id, line.product_id], connection);
      await this.movement(connection, order.store_id, line.product_id, actor, line.quantity, 'Hoàn tồn ' + order.code);
    }
  }
}
