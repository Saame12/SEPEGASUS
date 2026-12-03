import {check} from '../domain.js';

export class SessionService {
  constructor({sessions, users, tokenFactory}) {
    this.sessions = sessions; this.users = users; this.tokenFactory = tokenFactory;
  }

  async resolve(token, scope) {
    let user = token ? await this.sessions.findUser(token) : null;
    if (user?.role === 'employee' && !await this.users.isActiveSalesperson(user)) user = null;
    if (scope && user?.role !== scope) user = null;
    return user;
  }

  async issue(user) {
    const token = this.tokenFactory();
    await this.sessions.create(token, user.id);
    return token;
  }

  revoke(token) { return this.sessions.delete(token); }

  requireUser(user) { check(user, 'Vui lòng đăng nhập', 401); return user; }

  requireManager(user) {
    this.requireUser(user);
    check(user.role === 'manager' && user.store_id, 'Tài khoản cần được phân công cửa hàng', 403);
    return user;
  }
}
