import {check} from '../domain.js';

export class EmployeeController {
  constructor({employees, administration, authorize, authorizeManager}) { Object.assign(this, {employees, administration, authorize, authorizeManager}); }
  employee(req) { const user = this.authorize(req); check(user.role === 'employee', 'Chỉ nhân viên cửa hàng được phép', 403); return user; }
  registerRoutes(route) {
    route('get', '/api/employee/data', async (req, res) => res.json(await this.employees.get(this.employee(req))));
    route('post', '/api/manager/staff/:id/target', async (req, res) => res.json(await this.administration.target(this.authorizeManager(req), req.params.id, req.body)));
    route('post', '/api/manager/staff/:id/account', async (req, res) => res.status(201).json(await this.administration.account(this.authorizeManager(req), req.params.id, req.body)));
    route('post', '/api/employee/orders/:id/received', (req, res) => { this.employee(req); check(false, 'Quản lý cửa hàng xác nhận khách đã nhận trên SMW.', 403); });
  }
}
