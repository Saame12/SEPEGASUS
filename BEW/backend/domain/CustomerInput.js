import {check} from '../domain.js';

export class CustomerInput {
  static text(value, max = 255) {
    check(typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max,
      'Thông tin bắt buộc bị thiếu hoặc quá dài');
    return value.trim();
  }

  static phone(value) {
    value = this.text(value, 20);
    check(/^[+0-9 ()-]{9,20}$/.test(value), 'Số điện thoại không hợp lệ');
    return value;
  }
}
