import {request} from 'node:http';
import {request as secureRequest} from 'node:https';

export class NodeHttpProxy {
  forward(req, res, target) {
    const transport = target.url.protocol === 'https:' ? secureRequest : request;
    const upstream = transport(target.url, {method: req.method, headers: target.headers}, reply => {
      res.writeHead(reply.statusCode, reply.headers);
      reply.pipe(res);
    });
    upstream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(502, {'Content-Type': 'application/json; charset=utf-8'});
        res.end(JSON.stringify({error: 'Không kết nối được backend chung. Hãy chạy npm start từ thư mục SE.'}));
      } else res.destroy();
    });
    req.on('aborted', () => upstream.destroy());
    req.pipe(upstream);
  }
}
