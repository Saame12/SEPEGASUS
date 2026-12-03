import {check} from '../domain.js';
import {OrderCart} from '../domain/OrderCart.js';

/** New channels supply a PricingPolicy; the pricing algorithm does not switch on channel names. */
export class OrderPricingService {
  /** @param {{inventory: import('../contracts.js').InventoryReader, promotions: import('../contracts.js').DiscountCalculator, policies: Object<string, import('../contracts.js').PricingPolicy>}} dependencies */
  constructor({inventory, promotions, policies}) {
    this.inventory = inventory; this.promotions = promotions; this.policies = new Map(Object.entries(policies));
  }

  async quote(channel, connection, context) {
    const policy = this.policies.get(channel);
    if (!policy) throw new Error('Unsupported pricing channel: ' + channel);
    const cart = new OrderCart(context.input.items, policy.cartError);
    const promotionContext = await policy.prepare(connection, context);
    const lines = [];
    let subtotal = 0;
    for (const {id, quantity} of cart.items) {
      const product = await this.inventory.findForPricing(connection, promotionContext.store, id, context.lock);
      check(product && product.quantity >= quantity, policy.unavailable(product, id), 409);
      subtotal += product.price * quantity;
      lines.push(policy.line(product, quantity));
    }
    const promotion = await this.promotions.calculate(connection, {...await policy.promotionContext(connection, promotionContext), lines});
    return {lines, subtotal, total: subtotal - promotion.discount, ...promotion};
  }
}
