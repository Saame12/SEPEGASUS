export class CheckoutController {
  constructor({service, authorize, prefix}) { this.service = service; this.authorize = authorize; this.prefix = prefix; }
  registerRoutes(route) {
    route('post', this.prefix + '/quote', (req, res) => this.quote(req, res));
    route('post', this.prefix, (req, res) => this.create(req, res));
  }
  async quote(req, res) {
    const quote = await this.service.quote(this.authorize(req), req.body);
    res.json({subtotal: quote.subtotal, discount: quote.discount, total: quote.total,
      promotions: quote.snapshot.applied.map(({code, amount}) => ({code, amount}))});
  }
  async create(req, res) {
    const result = await this.service.create(this.authorize(req), req.body);
    res.status(201).json(result);
  }
}
