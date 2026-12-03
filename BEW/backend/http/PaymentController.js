export class PaymentController {
  constructor({payments, authorize}) { this.payments = payments; this.authorize = authorize; }
  registerRoutes(route) {
    route('post', '/api/orders/:id/pay-simulate', async (req, res) =>
      res.json(await this.payments.simulate(this.authorize(req), req.params.id, req.body.outcome)));
  }
}
