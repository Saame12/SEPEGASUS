export class AccountController {
  constructor({accounts, authorize}) { this.accounts = accounts; this.authorize = authorize; }
  registerRoutes(route) {
    route('get', '/api/me', async (req, res) => res.json(await this.accounts.get(req.user)));
    route('put', '/api/me', async (req, res) => res.json(await this.accounts.update(this.authorize(req), req.body)));
    route('post', '/api/me/password', async (req, res) => res.json(await this.accounts.changePassword(this.authorize(req), req.sessionToken, req.body)));
  }
}
