export class OrderController {
  constructor({read, customer, manager, authorize, authorizeManager}) {
    Object.assign(this, {read, customer, manager, authorize, authorizeManager});
  }
  registerRoutes(route) {
    route('get', '/api/orders', async (req, res) => res.json(await this.read.listFor(this.authorize(req))));
    route('post', '/api/orders/:id/requests', async (req, res) =>
      res.status(201).json(await this.customer.requestCancellation(this.authorize(req), req.params.id, req.body)));
    route('patch', '/api/manager/orders/:id', async (req, res) =>
      res.json(await this.manager.update(this.authorizeManager(req), req.params.id, req.body)));
    route('post', '/api/manager/orders/:id/accept-cancel', async (req, res) =>
      res.json(await this.manager.acceptCancellation(this.authorizeManager(req), req.params.id)));
    route('post', '/api/manager/requests/:id/resolve', async (req, res) =>
      res.json(await this.manager.resolveRequest(this.authorizeManager(req), req.params.id, req.body)));
  }
}
