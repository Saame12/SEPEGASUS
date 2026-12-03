export class OrderReadRepository {
  constructor(database) { this.database = database; }
  async listFor(user) {
    const list = await this.database.rows(`SELECT o.*,s.name store_name,s.address store_address,f.name staff_name FROM orders o JOIN stores s ON s.id=o.store_id LEFT JOIN staff f ON f.id=o.staff_id WHERE ${user.role === 'manager' ? 'o.store_id' : 'o.user_id'}=? ORDER BY o.id DESC`,
      [user.role === 'manager' ? user.store_id : user.id]);
    for (const order of list) {
      order.items = await this.database.rows('SELECT * FROM order_items WHERE order_id=?', [order.id]);
      order.history = await this.database.rows('SELECT h.*,u.name actor FROM order_history h JOIN users u ON u.id=h.actor_id WHERE order_id=? ORDER BY h.id', [order.id]);
      order.requests = await this.database.rows('SELECT * FROM service_requests WHERE order_id=?', [order.id]);
      order.return_cases = await this.database.rows('SELECT id,status,reason,decision_note,refund_total,completed_at,replacement_product_id,replacement_quantity,replacement_price,replacement_order_id FROM return_cases WHERE order_id=? ORDER BY id', [order.id]);
      for (const record of order.return_cases) record.lines = await this.database.rows('SELECT l.*,i.name FROM return_lines l JOIN order_items i ON i.id=l.order_item_id WHERE l.case_id=? ORDER BY i.id', [record.id]);
    }
    return list;
  }
}
