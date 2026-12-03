export class CatalogRepository {
  constructor(database) { this.database = database; }
  products(store) {
    return this.database.rows('SELECT p.*,c.name category,b.name brand,i.quantity-i.reserved-i.blocked AS quantity,i.quantity AS on_hand,i.reserved,i.blocked,i.minimum FROM products p JOIN categories c ON c.id=p.category_id JOIN brands b ON b.id=p.brand_id JOIN inventory i ON i.product_id=p.id AND i.store_id=? WHERE p.active=1 ORDER BY p.id', [store]);
  }
  stores() { return this.database.rows('SELECT * FROM stores'); }
  categories() { return this.database.rows('SELECT * FROM categories'); }
  brands() { return this.database.rows('SELECT * FROM brands'); }
}
