export class StoreController {
  constructor({stores, promotions, authorize}) { Object.assign(this, {stores, promotions, authorize}); }
  registerRoutes(route) {
    route('get', '/api/manager/data', async (req, res) => res.json(await this.stores.data(this.authorize(req))));
    route('post', '/api/manager/inventory', async (req, res) => res.json(await this.stores.adjustInventory(this.authorize(req), req.body)));
    route('post', '/api/manager/staff', async (req, res) => res.json(await this.stores.saveStaff(this.authorize(req), req.body)));
    route('post', '/api/manager/promotions', async (req, res) => res.json(await this.promotions.save(this.authorize(req), req.body)));
  }
}
