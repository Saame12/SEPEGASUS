/**
 * Structural ports for JavaScript constructor injection. These are documented
 * contracts, not runtime base classes or a claim of TypeScript type checking.
 *
 * @typedef {object} UnitOfWork
 * @property {function(function(object): Promise<*>): Promise<*>} transaction
 *
 * @typedef {object} QueryExecutor
 * @property {function(string, Array=, object=): Promise<*>} rows
 *
 * @typedef {object} InventoryReader
 * @property {function(object, number, number, boolean=): Promise<object|undefined>} findForPricing
 *
 * @typedef {object} DiscountCalculator
 * @property {function(object, object): Promise<object>} calculate
 *
 * @typedef {object} PricingPolicy
 * @property {string} cartError
 * @property {function(object, object): Promise<object>} prepare
 * @property {function(object, object): Promise<object>} promotionContext
 * @property {function(object, number): object} line
 * @property {function(object|undefined, number): string} unavailable
 */
export {};
