import {check} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class AuthService {
  constructor({users, passwords}) { this.users = users; this.passwords = passwords; }

  async login({email, password}, scope) {
    email = CustomerInput.text(email, 160).toLowerCase();
    password = CustomerInput.text(password, 128);
    const user = await this.users.findByEmail(email);
    check(user && this.passwords.verify(password, user.password_hash), 'Email hoặc mật khẩu không đúng', 401);
    const messages = {manager: 'Hãy dùng tài khoản quản lý tại trang quản lý',
      employee: 'Hãy dùng tài khoản nhân viên bán hàng trên SMA',
      customer: 'Hãy dùng tài khoản khách hàng tại trang mua hàng'};
    check(!scope || user.role === scope, messages[scope], 403);
    if (user.role === 'employee') check(await this.users.isActiveSalesperson(user), 'Tài khoản nhân viên đã ngừng hoạt động', 403);
    const {password_hash, ...publicUser} = user;
    return publicUser;
  }

  register(input) {
    const email = CustomerInput.text(input.email, 160).toLowerCase();
    check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 'Email không hợp lệ');
    const password = CustomerInput.text(input.password, 128);
    check(password.length >= 8, 'Mật khẩu tối thiểu 8 ký tự');
    return this.users.createCustomer({email, passwordHash: this.passwords.hash(password),
      name: CustomerInput.text(input.name, 120), phone: CustomerInput.phone(input.phone)});
  }
}
