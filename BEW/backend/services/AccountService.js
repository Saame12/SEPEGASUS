import {check, tier, nextTier} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';
import {CustomerProfile} from '../domain/CustomerProfile.js';

export class AccountService {
  constructor({users, sessions, passwords, unitOfWork}) { Object.assign(this, {users, sessions, passwords, unitOfWork}); }
  async get(user) {
    if (!user) return null;
    const spend = await this.users.completedSpend(user.id);
    return {...user, spend, tier: tier(spend), next_tier: nextTier(spend)};
  }
  async update(user, input) {
    check(user.role === 'customer', 'Chỉ khách hàng được phép', 403);
    const profile = CustomerProfile.parse(input), email = CustomerInput.text(input.email, 160).toLowerCase();
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Email không hợp lệ');
    await this.users.updateProfile(user.id, {...profile, email, name: CustomerInput.text(input.name, 120), phone: CustomerInput.phone(input.phone)});
    return {ok: true};
  }
  async changePassword(user, token, input) {
    check(user.role === 'customer', 'Chỉ khách hàng được phép', 403);
    const password = CustomerInput.text(input.new_password, 128);
    check(password.length >= 8, 'Mật khẩu tối thiểu 8 ký tự');
    await this.unitOfWork.transaction(async db => {
      const old = await this.users.passwordForUpdate(db, user.id);
      check(typeof input.current_password === 'string' && this.passwords.verify(input.current_password, old), 'Mật khẩu hiện tại không đúng', 400);
      await this.users.setPassword(db, user.id, this.passwords.hash(password));
      await this.sessions.deleteOthers(db, user.id, token);
    });
    return {ok: true};
  }
}
