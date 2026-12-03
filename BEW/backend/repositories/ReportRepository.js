export class ReportRepository {
  constructor(database) { this.database = database; }
  async summary(store, from, to) {
    return (await this.database.rows("SELECT COUNT(*) orders_count,SUM(status='pending') pending_count,SUM(status='returned') returned_count FROM orders WHERE store_id=? AND created_at>=? AND created_at<DATE_ADD(?,INTERVAL 1 DAY)", [store, from, to]))[0];
  }
  async sales(store, from, to) {
    return (await this.database.rows("SELECT COALESCE(SUM(total-refund_total),0) revenue,COALESCE(SUM(IF(channel='online',total-refund_total,0)),0) online_revenue,COALESCE(SUM(IF(channel='offline',total-refund_total,0)),0) offline_revenue FROM orders WHERE store_id=? AND status='completed' AND completed_at>=? AND completed_at<DATE_ADD(?,INTERVAL 1 DAY)", [store, from, to]))[0];
  }
  daily(store, from, to) {
    return this.database.rows("SELECT DATE_FORMAT(completed_at,'%Y-%m-%d') day,SUM(total-refund_total) revenue FROM orders WHERE store_id=? AND status='completed' AND completed_at>=? AND completed_at<DATE_ADD(?,INTERVAL 1 DAY) GROUP BY day ORDER BY day", [store, from, to]);
  }
}
