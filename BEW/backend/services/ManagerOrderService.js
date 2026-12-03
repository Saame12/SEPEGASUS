import {check, integer, canTransition} from '../domain.js';
import {canCancelOrder} from '../rules.js';
import {CustomerInput} from '../domain/CustomerInput.js';

export class ManagerOrderService {
  constructor({unitOfWork, orders, audit, stock, commissions, references}) {
    Object.assign(this, {unitOfWork, orders, audit, stock, commissions, references});
  }

  async update(user, orderId, input) {
    const id = integer(orderId);
    await this.unitOfWork.transaction(async db => {
      const order = await this.orders.storeOrder(db, id, user.store_id);
      check(order, 'Không tìm thấy đơn', 404);
      check(!['cancelled', 'returned', 'completed'].includes(order.status), 'Đơn đã kết thúc, chỉ được xem chi tiết', 409);
      check(order.status !== 'cancelling', 'Cửa hàng đã chấp nhận hủy. Mọi thao tác bán hàng bị khóa, chỉ được Hoàn tất hủy.', 409);
      if (input.staff_id !== undefined) {
        const staff = await this.orders.activeStaff(db, integer(input.staff_id), user.store_id);
        check(staff, 'Nhân viên không thuộc cửa hàng hoặc đã nghỉ');
        await this.orders.assign(db, id, staff.id);
        await this.audit.history(db, id, user.id, order.status, 'Phân công: ' + staff.name);
      }
      if (input.payment_status) await this.recordCash(db, user, order, input);
      if (input.status) await this.transition(db, user, order, input);
    });
    return {ok: true};
  }

  async recordCash(db, user, order, input) {
    check(order.payment_method === 'cash', 'Khách hàng phải xác nhận thanh toán trả trước', 409);
    check(order.status === 'received', 'COD chỉ ghi nhận thu tiền sau bước Đã nhận hàng', 409);
    check(input.payment_status === 'paid' && order.payment_status === 'unpaid', 'Trạng thái thanh toán không hợp lệ');
    await this.orders.markPaid(db, order.id);
    await this.orders.payment(db, order, user.id, 'success', this.references('MANAGER-SIM'));
    await this.orders.rejectPendingCancellations(db, order.id, 'COD đã thu tiền; không còn đủ điều kiện hủy');
    await this.audit.history(db, order.id, user.id, order.status, 'Quản lý xác nhận đã thu tiền (quy trình mô phỏng)');
  }

  async transition(db, user, order, input) {
    check((order.channel === 'offline' && order.status === 'confirmed' && input.status === 'received') ||
      canTransition(order.status, input.status, order.fulfillment), 'Chuyển trạng thái không hợp lệ');
    if (input.status === 'confirmed') check(order.payment_method === 'cash' || order.payment_status === 'paid' || input.payment_status === 'paid',
      'Thanh toán trả trước phải thành công trước khi cửa hàng xác nhận', 409);
    const cancel = await this.orders.pendingCancellation(db, order.id);
    if (cancel) {
      const note = 'Quản lý tiếp tục xử lý đơn, không chấp nhận yêu cầu hủy';
      await this.orders.resolveRequest(db, cancel.id, 'rejected', note);
      await this.audit.history(db, order.id, user.id, order.status, note);
    }
    check(order.staff_id || input.staff_id, 'Cần phân công nhân viên trước');
    if (input.status === 'completed') check(order.payment_status === 'paid' || input.payment_status === 'paid', 'Phải xác nhận đã thanh toán trước khi hoàn tất');
    if (input.status === 'confirmed' && order.stock_state) {
      check(order.stock_state === 'reserved', 'Đơn không còn giữ tồn kho', 409);
      await this.stock.deductReservation(db, order, user.id);
    }
    await this.orders.status(db, order.id, input.status);
    if (input.status === 'completed') await this.commissions.recognize(db, order.id);
    await this.audit.history(db, order.id, user.id, input.status, 'Cập nhật trạng thái');
  }

  async acceptCancellation(user, orderId) {
    const id = integer(orderId);
    await this.unitOfWork.transaction(async db => {
      const order = await this.orders.storeOrder(db, id, user.store_id);
      check(order, 'Không tìm thấy đơn', 404);
      check(canCancelOrder(order), 'Đơn không còn đủ điều kiện hủy theo thanh toán/trạng thái', 409);
      const request = await this.orders.pendingCancellation(db, id);
      check(request, 'Không có yêu cầu hủy đang chờ duyệt', 409);
      await this.orders.status(db, id, 'cancelling');
      await this.orders.cancellationNote(db, request.id, 'Cửa hàng đã chấp nhận hủy, chờ hoàn tất hủy');
      await this.audit.history(db, id, user.id, 'cancelling', 'Quản lý chấp nhận hủy; khóa toàn bộ thao tác bán hàng, chờ hoàn tất hủy');
    });
    return {ok: true, status: 'cancelling'};
  }

  async resolveRequest(user, requestId, input) {
    const id = integer(requestId);
    check(['approved', 'rejected'].includes(input.decision), 'Quyết định không hợp lệ');
    await this.unitOfWork.transaction(async db => {
      const orderId = await this.orders.requestOrder(db, id);
      check(orderId, 'Không tìm thấy yêu cầu', 404);
      const order = await this.orders.storeOrder(db, orderId, user.store_id);
      check(order, 'Không tìm thấy yêu cầu', 404);
      const request = await this.orders.request(db, id);
      check(request.status === 'pending', 'Yêu cầu đã được xử lý', 409);
      check(!(request.type === 'cancel' && order.status === 'cancelling' && input.decision === 'rejected'), 'Đã chấp nhận hủy, không thể tiếp tục xử lý đơn', 409);
      let status = order.status;
      if (input.decision === 'approved') {
        if (request.type === 'return') check(!await this.orders.hasReturn(db, order.id), 'Đơn đã có hồ sơ trả hàng', 409);
        check(request.type === 'cancel' ? order.status === 'cancelling' : order.status === 'completed',
          request.type === 'cancel' ? 'Cần Chấp nhận hủy trước khi Hoàn tất hủy' : 'Đơn không còn đủ điều kiện', 409);
        status = request.type === 'cancel' ? 'cancelled' : 'returned';
        await this.stock.restore(db, order, user.id);
        if (order.payment_status === 'paid') await this.orders.payment(db, order, user.id, 'refund', this.references('REFUND'));
        await this.orders.refundStatus(db, order.id, status);
      }
      await this.orders.resolveRequest(db, id, input.decision, CustomerInput.text(input.note));
      await this.audit.history(db, order.id, user.id, status, `${request.type === 'cancel' ? 'Hủy' : 'Trả hàng'}: ${input.decision} — ${input.note}`);
    });
    return {ok: true};
  }
}
