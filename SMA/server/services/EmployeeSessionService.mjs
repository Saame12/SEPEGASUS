import {BridgeError} from '../domain/BridgeError.mjs';

export class EmployeeSessionService {
  constructor({gateway, sessions}) { this.gateway = gateway; this.sessions = sessions; }
  async login({email, password}) {
    if (typeof email !== 'string' || typeof password !== 'string') throw new BridgeError(400, 'Nhập email và mật khẩu.');
    this.sessions.assertCapacity();
    const {value, cookie} = await this.gateway.login(email, password);
    if (!cookie || value.role !== 'employee') throw new BridgeError(403, 'Cần tài khoản nhân viên bán hàng.');
    return {token: this.sessions.create(cookie)};
  }
  cookie(token) { return this.sessions.get(token).cookie; }
  async logout(token) {
    const cookie = this.cookie(token);
    this.sessions.delete(token);
    await this.gateway.logout(cookie);
    return {ok: true};
  }
}
