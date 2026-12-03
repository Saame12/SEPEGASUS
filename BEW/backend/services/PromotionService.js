import {check, integer} from '../domain.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class PromotionService {
  constructor(promotions) { this.promotions = promotions; }
  async save(user, input) {
    const percent = integer(input.percent, 1, 100), min = integer(input.min_total, 0, 1000000000), max = integer(input.max_discount, 1, 1000000000);
    const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
    check(validDate(input.starts_at) && validDate(input.ends_at) && input.ends_at >= input.starts_at, 'Ngày khuyến mãi không hợp lệ');
    const minAge = input.min_age === '' || input.min_age == null ? null : integer(input.min_age, 0, 120);
    const maxAge = input.max_age === '' || input.max_age == null ? null : integer(input.max_age, 0, 120);
    check(minAge === null || maxAge === null || minAge <= maxAge, 'Khoảng tuổi không hợp lệ');
    const gender = input.gender || '', occupation = String(input.occupation || '').trim().slice(0, 80), channel = input.channel || 'all';
    check(['', 'male', 'female', 'other'].includes(gender) && ['all', 'online', 'offline'].includes(channel), 'Điều kiện khuyến mãi không hợp lệ');
    const code = CustomerInput.text(input.code, 40).toUpperCase();
    check(!await this.promotions.hasCompanyCode(code), 'Mã đã dùng cho chương trình doanh nghiệp', 409);
    const skus = input.skus || [], categories = input.category_ids || [];
    check(Array.isArray(skus) && skus.length <= 100 && skus.every(x => typeof x === 'string' && x.length <= 40) && Array.isArray(categories) && categories.every(x => Number.isSafeInteger(x)), 'Phạm vi sản phẩm không hợp lệ');
    for (const sku of skus) check(await this.promotions.hasSku(sku), 'SKU không tồn tại');
    for (const id of categories) check(await this.promotions.hasCategory(id), 'Danh mục không tồn tại');
    const school = String(input.school || '').trim().slice(0, 160), memberTier = input.member_tier || '';
    check(['', 'Silver', 'Gold', 'Platinum', 'Diamond'].includes(memberTier), 'Hạng thành viên không hợp lệ');
    const values = [code, CustomerInput.text(input.name, 160), percent, min, max, input.starts_at, input.ends_at, input.active === false ? 0 : 1,
      minAge, maxAge, gender, occupation, channel, input.stackable === true, integer(input.priority_order || 0, 0, 1000000), JSON.stringify(skus), JSON.stringify(categories), school, memberTier];
    const result = await this.promotions.save(user.store_id, input.id ? integer(input.id) : null, values);
    if (input.id) check(result.affectedRows, 'Không được sửa khuyến mãi công ty/cửa hàng khác', 403);
    return {ok: true};
  }
}
