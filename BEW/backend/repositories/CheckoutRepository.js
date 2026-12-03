/** Persistence commands used only inside the checkout unit of work. */
export class CheckoutRepository {
  constructor(database) { this.database = database; }

  async storeExists(connection, store) {
    return (await this.database.rows('SELECT id FROM stores WHERE id=? FOR SHARE', [store], connection)).length > 0;
  }

  async createOnline(connection, order, quote, minutes) {
    const result = await this.database.rows('INSERT INTO orders(code,user_id,store_id,customer_name,phone,address,fulfillment,payment_method,subtotal,discount,total,promo_code,stock_state,reserved_until,promotion_snapshot) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,TIMESTAMPADD(MINUTE,?,NOW()),?)',
      [order.code, order.user.id, order.store, order.name, order.phone, order.address, order.fulfillment,
        order.paymentMethod, quote.subtotal, quote.discount, quote.total, quote.code, 'reserved', minutes, JSON.stringify(quote.snapshot)], connection);
    return result.insertId;
  }

  async guest(connection, createPasswordHash) {
    const [existing] = await this.database.rows("SELECT id FROM users WHERE email='walkin@v0tech.local'", [], connection);
    if (existing) return existing.id;
    const result = await this.database.rows("INSERT INTO users(email,password_hash,name,phone,role) VALUES(?,?,?,?,'customer') ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)",
      ['walkin@v0tech.local', createPasswordHash(), 'Khách mua trực tiếp', '0000000000'], connection);
    return result.insertId;
  }

  async createOffline(connection, order, quote, guestId) {
    const result = await this.database.rows("INSERT INTO orders(code,user_id,store_id,staff_id,customer_name,phone,fulfillment,payment_method,payment_status,status,subtotal,discount,total,promo_code,commission_rate,channel,promotion_snapshot) VALUES(?,?,?,?,?,?,'pickup',?,?,'confirmed',?,?,?,?,5,'offline',?)",
      [order.code, guestId, order.user.store_id, order.user.staff_id, order.name, order.phone, order.paymentMethod,
        order.paymentStatus, quote.subtotal, quote.discount, quote.total, quote.code, JSON.stringify(quote.snapshot)], connection);
    return result.insertId;
  }

  addLine(connection, orderId, product, quantity) {
    return this.database.rows('INSERT INTO order_items(order_id,product_id,name,quantity,price,sku_snapshot) VALUES(?,?,?,?,?,?)',
      [orderId, product.id, product.name, quantity, product.price, product.sku], connection);
  }

  markDeducted(connection, orderId) {
    return this.database.rows("UPDATE orders SET stock_state='deducted' WHERE id=?", [orderId], connection);
  }

  payment(connection, orderId, order, reference) {
    return this.database.rows('INSERT INTO payment_records(order_id,actor_id,method,result,amount,reference) VALUES(?,?,?,?,?,?)',
      [orderId, order.user.id, order.paymentMethod, 'success', order.total, reference], connection);
  }

  history(connection, orderId, userId, status, note) {
    return this.database.rows('INSERT INTO order_history(order_id,actor_id,status,note) VALUES(?,?,?,?)',
      [orderId, userId, status, note], connection);
  }
}
