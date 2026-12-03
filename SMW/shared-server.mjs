import {createServer} from 'node:http';
import {ProxyRoutePolicy} from './server/ProxyRoutePolicy.mjs';
import {NodeHttpProxy} from './server/NodeHttpProxy.mjs';
import {SmwProxyApplication} from './server/SmwProxyApplication.mjs';

const application = new SmwProxyApplication({policy: new ProxyRoutePolicy(process.env.SMW_BEW_URL || 'http://127.0.0.1:4318'), transport: new NodeHttpProxy()});
const server = createServer((req, res) => application.handle(req, res));
server.listen(Number(process.env.SMW_PORT || 4317), process.env.SMW_HOST || '127.0.0.1', () =>
  console.log('SMW dùng chung MySQL: http://127.0.0.1:' + (process.env.SMW_PORT || 4317)));
export {server};
