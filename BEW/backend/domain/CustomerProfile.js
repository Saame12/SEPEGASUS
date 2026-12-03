import {check} from '../domain.js';
import {CustomerInput} from './CustomerInput.js';

export class CustomerProfile {
  static parse(input) {
    const dob = input.dob ? CustomerInput.text(input.dob, 10) : null;
    if (dob) {
      const date = new Date(dob);
      check(/^\d{4}-\d{2}-\d{2}$/.test(dob) && !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === dob && dob >= '1900-01-01' && date <= new Date(), 'Ngày sinh không hợp lệ');
    }
    const gender = input.gender || '';
    check(['', 'male', 'female', 'other'].includes(gender), 'Giới tính không hợp lệ');
    return {dob, gender, school: typeof input.school === 'string' ? input.school.trim().slice(0, 160) : '',
      occupation: typeof input.occupation === 'string' ? input.occupation.trim().slice(0, 80) : '',
      address: typeof input.address === 'string' ? input.address.trim().slice(0, 255) : ''};
  }
}
