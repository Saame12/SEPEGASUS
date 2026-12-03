export class SmwProxyApplication {
  constructor({policy, transport}) { this.policy = policy; this.transport = transport; }
  handle(req, res) {
    if (!this.policy.accepts(req)) {
      res.writeHead(403, {'Content-Type': 'application/json; charset=utf-8'});
      res.end(JSON.stringify({error: 'Nguồn yêu cầu không hợp lệ'}));
      return;
    }
    this.transport.forward(req, res, this.policy.resolve(req));
  }
}
