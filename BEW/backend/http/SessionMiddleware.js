import {check} from '../domain.js';

/** Cookie/header parsing belongs to HTTP; the session service knows neither Express nor cookies. */
export class SessionMiddleware {
  constructor(sessions) { this.sessions = sessions; }

  async handle(req, res, next) {
    try {
      res.setHeader('Cache-Control', 'no-store');
      const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(s => s.trim().split('=')));
      const scope = req.headers['x-session-scope'] || (req.originalUrl.startsWith('/api/smw/') ? 'manager' : undefined);
      check(scope === undefined || ['customer', 'manager', 'employee'].includes(scope), 'Phạm vi đăng nhập không hợp lệ');
      req.sessionScope = scope;
      req.sessionCookie = scope ? 'v0sid_' + scope :
        (cookies.v0sid_customer ? 'v0sid_customer' : cookies.v0sid_manager ? 'v0sid_manager' : cookies.v0sid_employee ? 'v0sid_employee' : 'v0sid');
      req.sessionToken = cookies[req.sessionCookie] || cookies.v0sid;
      if (!cookies[req.sessionCookie] && cookies.v0sid) req.sessionCookie = 'v0sid';
      req.user = await this.sessions.resolve(req.sessionToken, scope);
      next();
    } catch (error) { next(error); }
  }

  async issue(res, user) {
    const token = await this.sessions.issue(user);
    res.cookie('v0sid_' + user.role, token, {httpOnly: true, sameSite: 'lax', maxAge: 604800000,
      secure: process.env.NODE_ENV === 'production'});
  }
}
