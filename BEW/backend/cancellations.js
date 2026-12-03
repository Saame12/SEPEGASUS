import {rows,tx} from './db.js';
import {check,integer} from './domain.js';
import {canCancelOrder} from './rules.js';
import {changeReservation} from './reservations.js';
import {randomBytes} from 'node:crypto';

// The order row is always locked before the request and inventory rows.
export function registerCancellations({route,auth,manager,text,history}) {
  route('post','/api/orders/:id/requests',async(req,res)=>{
    const u=auth(req),id=integer(req.params.id),reason=text(req.body.reason);
    check(req.body.type==='cancel','Chức năng đổi/trả đã được bỏ khỏi phạm vi hiện tại',410);
    await tx(async db=>{
      const [o]=await rows('SELECT * FROM orders WHERE id=? AND user_id=? FOR UPDATE',[id,u.id],db);
      check(o&&u.role==='customer','Không tìm thấy đơn',404);
      check(canCancelOrder(o),'Đơn không còn đủ điều kiện yêu cầu huỷ',409);
      const [existing]=await rows("SELECT id FROM service_requests WHERE order_id=? AND type='cancel' FOR UPDATE",[id],db);
      check(!existing,'Đơn đã có yêu cầu huỷ',409);
      await rows("INSERT INTO service_requests(order_id,type,reason) VALUES(?,'cancel',?)",[id,reason],db);
      await rows("UPDATE orders SET status='cancel_pending',cancel_requested_at=NOW() WHERE id=?",[id],db);
      await history(db,id,u.id,'cancel_pending','Khách yêu cầu huỷ: '+reason);
    });
    res.status(201).json({ok:true,status:'cancel_pending',request_status:'pending'});
  });

  async function cancel(req,res,requestOnly=false){
    const u=manager(req),id=integer(req.params.id);
    await tx(async db=>{
      const [o]=await rows('SELECT * FROM orders WHERE id=? AND store_id=? FOR UPDATE',[id,u.store_id],db);
      check(o,'Không tìm thấy đơn',404);
      const waiting=['cancel_pending','cancelling'].includes(o.status);
      check(waiting||(!requestOnly&&o.status==='pending'&&o.channel==='online'),
        'Sau xác nhận, chỉ được huỷ khi khách hàng yêu cầu',409);
      const [request]=await rows("SELECT * FROM service_requests WHERE order_id=? AND type='cancel' AND status='pending' FOR UPDATE",[id],db);
      check(!waiting||request,'Không có yêu cầu huỷ đang chờ',409);
      const note=waiting?'Quản lý xác nhận yêu cầu huỷ của khách hàng':text(req.body.reason);
      if(o.stock_state) await changeReservation(db,o,'released',u.id);
      else {
        // Old imported orders used immediate stock deduction without a ledger.
        const items=await rows('SELECT * FROM order_items WHERE order_id=? ORDER BY product_id',[id],db);
        for(const l of items){
          await rows('UPDATE inventory SET quantity=quantity+? WHERE store_id=? AND product_id=?',[l.quantity,o.store_id,l.product_id],db);
          await rows('INSERT INTO inventory_movements(store_id,product_id,actor_id,delta,note) VALUES(?,?,?,?,?)',[o.store_id,l.product_id,u.id,l.quantity,'Hoàn tồn '+o.code],db);
        }
        await rows("UPDATE orders SET stock_state='released' WHERE id=?",[id],db);
      }
      if(o.payment_status==='paid') await rows('INSERT INTO payment_records(order_id,actor_id,method,result,amount,reference) VALUES(?,?,?,?,?,?)',
        [id,u.id,o.payment_method,'refund',o.total,'CANCEL-'+randomBytes(12).toString('hex')],db);
      await rows("UPDATE orders SET status='cancelled',cancelled_at=NOW(),payment_status=IF(payment_status='paid','refunded',payment_status) WHERE id=?",[id],db);
      if(request) await rows("UPDATE service_requests SET status='approved',note=? WHERE id=?",[note,request.id],db);
      await history(db,id,u.id,'cancelled',note);
    });
    res.json({ok:true,status:'cancelled'});
  }
  route('post','/api/manager/orders/:id/cancel',(req,res)=>cancel(req,res));
  route('post','/api/manager/orders/:id/confirm-cancel',(req,res)=>cancel(req,res,true));
  // Compatibility URL also performs the complete, single confirmation.
  route('post','/api/manager/orders/:id/accept-cancel',(req,res)=>cancel(req,res,true));
  route('post','/api/manager/requests/:id/resolve',async(req,res)=>{
    manager(req);
    check(false,'Yêu cầu huỷ chỉ có thao tác Xác nhận yêu cầu huỷ trên đơn hàng',409);
  });
}
