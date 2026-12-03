export class ReportController {
  constructor({reports, stores, pdf, authorize}) { Object.assign(this, {reports, stores, pdf, authorize}); }
  registerRoutes(route) {
    route('get', '/api/manager/reports', (req, res) => this.show(req, res));
    route('get', '/api/manager/reports/pdf', (req, res) => this.show(req, res));
  }
  async show(req, res) {
    const user = this.authorize(req), from = req.query.from || '2000-01-01', to = req.query.to || '2099-12-31';
    const result = await this.reports.get(user, {from, to});
    if (!req.path.endsWith('/pdf')) return res.json(result);
    const store = await this.stores.find(user.store_id);
    const sections = [['Tổng hợp', [[store.name, from, to], ['Doanh thu thuần', 'Online', 'Tại quầy'],
      [result.summary.revenue, result.summary.online_revenue, result.summary.offline_revenue]]],
    ['Doanh thu theo ngày', [['Ngày', 'Doanh thu'], ...result.daily.map(d => [d.day, d.revenue])]],
    ['KPI và hoa hồng', [['Kỳ', 'Nhân viên', 'Doanh số cá nhân', 'Mục tiêu', 'Hoa hồng'], ...result.details.map(d => [d.period, d.name, d.actual, d.target, d.commission])]]];
    res.type('pdf').attachment('Pegasus-SMW.pdf').send(await this.pdf('PEGASUS · BÁO CÁO CỬA HÀNG', sections));
  }
}
