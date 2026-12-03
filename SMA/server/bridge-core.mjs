import {createServer} from 'node:http';
import {EmployeeGateway} from './infrastructure/EmployeeGateway.mjs';
import {MemorySessionStore} from './infrastructure/MemorySessionStore.mjs';
import {EmployeeSessionService} from './services/EmployeeSessionService.mjs';
import {EmployeeWorkspaceService} from './services/EmployeeWorkspaceService.mjs';
import {CounterSaleService} from './services/CounterSaleService.mjs';
import {BridgeController} from './http/BridgeController.mjs';

export function createBridge(base, {gateway = new EmployeeGateway(base), sessions = new MemorySessionStore()} = {}) {
  const controller = new BridgeController({sessions: new EmployeeSessionService({gateway, sessions}),
    workspace: new EmployeeWorkspaceService(gateway), sales: new CounterSaleService(gateway)});
  return createServer((req, res) => controller.handle(req, res));
}
