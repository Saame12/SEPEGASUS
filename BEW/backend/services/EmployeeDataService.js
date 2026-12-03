export class EmployeeDataService {
  constructor({staff, stores, orders, commissions, clock = () => new Date()}) {
    Object.assign(this, {staff, stores, orders, commissions, clock});
  }
  async get(user) {
    const now = this.clock(), period = now.toLocaleDateString('en-CA').slice(0, 7) + '-01';
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString('en-CA');
    const report = await this.commissions.report(user.store_id, period, end);
    return {staff: await this.staff.find(user.store_id, user.staff_id),
      orders: (await this.orders.listFor({...user, role: 'manager'})).filter(order => order.staff_id === user.staff_id),
      commission: report.details.filter(row => row.id === user.staff_id), store: await this.stores.find(user.store_id)};
  }
}
