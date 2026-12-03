import {pricingService} from './composition.js';

export const priceOnlineOrder = (connection, user, store, input, {lockStock = false} = {}) =>
  pricingService.quote('online', connection, {user, store, input, lock: lockStock});
