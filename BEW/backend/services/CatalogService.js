import {integer} from '../domain.js';

export class CatalogService {
  constructor({catalog, promotions}) { this.catalog = catalog; this.promotions = promotions; }
  async get(storeId = 1) {
    const store = integer(storeId);
    return {products: await this.catalog.products(store), stores: await this.catalog.stores(),
      categories: await this.catalog.categories(), brands: await this.catalog.brands(),
      promotions: await this.promotions.list(store), paymentMethods: ['cash', 'bank_transfer', 'card']};
  }
}
