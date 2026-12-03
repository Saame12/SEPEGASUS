import {check} from '../domain.js';

export class StoreReportService {
  constructor({reports, commissions}) { this.reports = reports; this.commissions = commissions; }
  async get(user, {from = '2000-01-01', to = '2099-12-31'}) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) && from <= to, 'Khoảng ngày không hợp lệ');
    const summary = await this.reports.summary(user.store_id, from, to);
    const sales = await this.reports.sales(user.store_id, from, to);
    const daily = await this.reports.daily(user.store_id, from, to);
    const commissions = await this.commissions.report(user.store_id, from, to);
    return {summary: {...summary, ...sales}, ...commissions, daily};
  }
}
