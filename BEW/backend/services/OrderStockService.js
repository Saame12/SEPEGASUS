export class OrderStockService {
  constructor({inventory, reservations}) { this.inventory = inventory; this.reservations = reservations; }
  async deductReservation(db, order, actor) {
    await this.reservations.change(db, order, 'deducted', actor);
    await this.inventory.snapshotCosts(db, order.id);
  }
  async restore(db, order, actor) {
    if (order.stock_state) return this.reservations.change(db, order, 'released', actor);
    return this.inventory.restoreLegacyOrder(db, order, actor);
  }
}
