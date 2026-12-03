export class CatalogController {
  constructor(catalog) { this.catalog = catalog; }
  registerRoutes(route) {
    route('get', '/api/catalog', async (req, res) => res.json(await this.catalog.get(req.query.store || 1)));
  }
}
