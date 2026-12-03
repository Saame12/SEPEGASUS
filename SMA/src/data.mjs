import {SmaApiClient} from './infrastructure/SmaApiClient.mjs';
import {EmployeeAppService} from './services/EmployeeAppService.mjs';

export const createLive = (url, options) => new EmployeeAppService(new SmaApiClient(url, options));
