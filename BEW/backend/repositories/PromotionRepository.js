export class PromotionRepository {
  constructor(database) { this.database = database; }
  async hasCompanyCode(code) { return (await this.database.rows('SELECT id FROM bm_campaigns WHERE code=?', [code])).length > 0; }
  async hasSku(sku) { return (await this.database.rows('SELECT id FROM products WHERE sku=?', [sku])).length > 0; }
  async hasCategory(id) { return (await this.database.rows('SELECT id FROM categories WHERE id=?', [id])).length > 0; }
  save(store, id, values) {
    if (id) return this.database.rows('UPDATE promotions SET code=?,name=?,percent=?,min_total=?,max_discount=?,starts_at=?,ends_at=?,active=?,min_age=?,max_age=?,gender=?,occupation=?,channel=?,stackable=?,priority_order=?,skus=?,category_ids=?,school=?,member_tier=?,auto_apply=1 WHERE id=? AND store_id=?', [...values, id, store]);
    return this.database.rows('INSERT INTO promotions(code,name,percent,min_total,max_discount,starts_at,ends_at,active,min_age,max_age,gender,occupation,channel,stackable,priority_order,skus,category_ids,school,member_tier,store_id,auto_apply) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1)', [...values, store]);
  }
}
