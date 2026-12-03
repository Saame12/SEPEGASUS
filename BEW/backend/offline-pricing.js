import {pricingService, inventory} from './composition.js';

// Stable API for return/exchange flows while construction lives in the composition root.
export const priceOfflineOrder = (connection, user, input, profile, {lock = false} = {}) =>
  pricingService.quote('offline', connection, {user, input, profile, lock});
export const snapshotCosts = (connection, orderId) => inventory.snapshotCosts(connection, orderId);
