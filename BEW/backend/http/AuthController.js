import {check} from '../domain.js';

export class LoginThrottle {
  constructor({clock = Date.now, limit = 15, windowMs = 60000} = {}) {
    this.clock = clock; this.limit = limit; this.windowMs = windowMs; this.attempts = new Map();
  }
  consume(key) {
    const now = this.clock();
    const old = this.attempts.get(key);
    const entry = old && old.until > now ? old : {count: 0, until: now + this.windowMs};
    this.attempts.set(key, entry);
    check(++entry.count <= this.limit, 'Thử lại sau một phút', 429);
  }
}

export class AuthController {
  constructor({auth, sessions, cookies, throttle}) {
    this.auth = auth; this.sessions = sessions; this.cookies = cookies; this.throttle = throttle;
  }
  registerRoutes(route) {
    route('post', '/api/auth/login', (req, res) => this.login(req, res));
    route('post', '/api/auth/register', (req, res) => this.register(req, res));
    route('post', '/api/auth/logout', (req, res) => this.logout(req, res));
  }
  async login(req, res) {
    this.throttle.consume(req.ip);
    const user = await this.auth.login(req.body, req.sessionScope);
    await this.cookies.issue(res, user);
    res.json(user);
  }
  async register(req, res) {
    const user = await this.auth.register(req.body);
    await this.cookies.issue(res, user);
    res.status(201).json({id: user.id});
  }
  async logout(req, res) {
    if (req.user) { await this.sessions.revoke(req.sessionToken); res.clearCookie(req.sessionCookie); }
    if (req.sessionScope) res.clearCookie('v0sid_' + req.sessionScope);
    res.json({ok: true});
  }
}
