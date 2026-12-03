/** All SQL for the order status/cancellation aggregate; every write receives the active transaction. */
export class OrderLifecycleRepository {
  constructor(database) { this.database = database; }
  async storeOrder(db, id, store) {
    return (await this.database.rows('SELECT * FROM orders WHERE id=? AND store_id=? FOR UPDATE', [id, store], db))[0];
  }
  async customerOrder(db, id, user) {
    return (await this.database.rows('SELECT * FROM orders WHERE id=? AND user_id=? FOR UPDATE', [id, user], db))[0];
  }
  async activeStaff(db, id, store) {
    return (await this.database.rows("SELECT * FROM staff WHERE id=? AND store_id=? AND active=1 AND kind IN ('sales','manager')", [id, store], db))[0];
  }
  assign(db, id, staff) { return this.database.rows('UPDATE orders SET staff_id=?,commission_rate=? WHERE id=?', [staff, 5, id], db); }
  markPaid(db, id) { return this.database.rows("UPDATE orders SET payment_status='paid' WHERE id=?", [id], db); }
  status(db, id, status) { return this.database.rows('UPDATE orders SET status=? WHERE id=?', [status, id], db); }
  payment(db, order, actor, result, reference) {
    return this.database.rows('INSERT INTO payment_records(order_id,actor_id,method,result,amount,reference) VALUES(?,?,?,?,?,?)',
      [order.id, actor, order.payment_method, result, order.total, reference], db);
  }
  rejectPendingCancellations(db, id, note) {
    return this.database.rows("UPDATE service_requests SET status='rejected',note=? WHERE order_id=? AND type='cancel' AND status='pending'", [note, id], db);
  }
  async pendingCancellation(db, id) {
    return (await this.database.rows("SELECT * FROM service_requests WHERE order_id=? AND type='cancel' AND status='pending' FOR UPDATE", [id], db))[0];
  }
  cancellationNote(db, id, note) { return this.database.rows('UPDATE service_requests SET note=? WHERE id=?', [note, id], db); }
  async requestOrder(db, id) {
    return (await this.database.rows('SELECT order_id FROM service_requests WHERE id=?', [id], db))[0]?.order_id;
  }
  async request(db, id) { return (await this.database.rows('SELECT * FROM service_requests WHERE id=? FOR UPDATE', [id], db))[0]; }
  async hasReturn(db, id) {
    return (await this.database.rows("SELECT id FROM return_cases WHERE order_id=? AND status<>'rejected' LIMIT 1", [id], db)).length > 0;
  }
  resolveRequest(db, id, decision, note) { return this.database.rows('UPDATE service_requests SET status=?,note=? WHERE id=?', [decision, note, id], db); }
  refundStatus(db, id, status) {
    return this.database.rows("UPDATE orders SET status=?,payment_status=IF(payment_status='paid','refunded',payment_status) WHERE id=?", [status, id], db);
  }
  createCancellation(db, id, reason) {
    return this.database.rows("INSERT INTO service_requests(order_id,type,reason,status,note) VALUES(?,'cancel',?,'pending','')", [id, reason], db);
  }
  paymentStatus(db, id, status) { return this.database.rows('UPDATE orders SET payment_status=? WHERE id=?', [status, id], db); }
}
