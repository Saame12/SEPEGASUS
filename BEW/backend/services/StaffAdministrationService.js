import {check, integer} from '../domain.js';
import {validPeriod} from '../rules.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class StaffAdministrationService {
  constructor({staff, passwords}) { this.staff = staff; this.passwords = passwords; }
  async target(user, staffId, input) {
    const id = integer(staffId), period = validPeriod(input.period), target = integer(input.target, 1, 99999999999999);
    check(await this.staff.find(user.store_id, id), 'Không tìm thấy nhân viên', 404);
    await this.staff.setTarget(id, period, target);
    return {ok: true};
  }
  async account(user, staffId, input) {
    const id = integer(staffId), staff = await this.staff.find(user.store_id, id, {active: true});
    check(staff && staff.kind === 'sales', 'Chỉ cấp tài khoản bán hàng cho nhân viên bán hàng đang làm việc', 404);
    check(!await this.staff.hasAccount(id), 'Nhân viên đã có tài khoản', 409);
    const email = CustomerInput.text(input.email, 160).toLowerCase(), password = CustomerInput.text(input.password, 128);
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Email không hợp lệ');
    check(password.length >= 8, 'Mật khẩu tối thiểu 8 ký tự');
    await this.staff.createAccount(user, staff, email, this.passwords.hash(password));
    return {ok: true};
  }
}
