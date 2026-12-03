import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import mysql from 'mysql2/promise';
import {config} from '../backend/db.js';

test('SMW / SMA / BEW: database chung, huỷ một bước, khoá trạng thái, dữ liệu và phân quyền',{timeout:90000},async t=>{
 const database='v0_store_test_'+process.pid;
 const env={...process.env,DB_NAME:database,HOST:'127.0.0.1',PORT:'44181',SMW_PORT:'44182',SMA_PORT:'44183',SMW_BEW_URL:'http://127.0.0.1:44181',SMA_BEW_URL:'http://127.0.0.1:44181'};
 const children=[];let db;
 function command(file){const r=spawnSync(process.execPath,[file],{env,encoding:'utf8',windowsHide:true});assert.equal(r.status,0,r.stderr);}
 async function start(file,url){const p=spawn(process.execPath,[file],{env,windowsHide:true,stdio:['ignore','pipe','pipe']});children.push(p);let log='';p.stderr.on('data',x=>log+=x);for(let i=0;i<100;i++){if(p.exitCode!==null)throw Error(log);try{const r=await fetch(url,{signal:AbortSignal.timeout(300)});if(r.status<500)return;}catch{}await delay(50);}throw Error('Startup timeout: '+log);}
 async function call(path,{method='GET',body,cookie,token,status=200,origin='http://127.0.0.1:44181'}={}){
  const r=await fetch(origin+path,{method,headers:{'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});
  const value=await r.json();assert.equal(r.status,status,method+' '+path+': '+JSON.stringify(value));return {value,cookie:r.headers.get('set-cookie')?.split(';')[0]};
 }
 try{
  command('scripts/seed-integration.fixture.mjs');command('scripts/setup-db.js');
  db=await mysql.createConnection({...config,database});
  await db.query('UPDATE products SET average_cost=FLOOR(price*0.65)');
  await start('server.js','http://127.0.0.1:44181/api/health');
  await start('../SMW/shared-server.mjs','http://127.0.0.1:44182/');
  await start('../SMA/server/bridge.mjs','http://127.0.0.1:44183/workspace');
  const customer=(await call('/api/auth/login',{method:'POST',body:{email:'nam@example.com',password:'Demo@12345'}})).cookie;
  const other=(await call('/api/auth/login',{method:'POST',body:{email:'ha@example.com',password:'Demo@12345'}})).cookie;
  const manager=(await call('/api/auth/login',{method:'POST',body:{email:'manager.q1@v0tech.vn',password:'Demo@12345'},origin:'http://127.0.0.1:44182'})).cookie;
  const managerOther=(await call('/api/auth/login',{method:'POST',body:{email:'manager.td@v0tech.vn',password:'Demo@12345'}})).cookie;
  const {value:{token}}=await call('/login',{method:'POST',body:{email:'staff.q1@v0tech.vn',password:'Demo@12345'},origin:'http://127.0.0.1:44183'});
  const smw=(path,options={})=>call('/api'+path,{cookie:manager,origin:'http://127.0.0.1:44182',...options});
  const sma=(path,options={})=>call(path,{token,origin:'http://127.0.0.1:44183',...options});
  const create=async(method='cash',product=3)=> (await call('/api/orders',{method:'POST',cookie:customer,status:201,body:{store_id:1,customer_name:'Khách kiểm thử',phone:'0900000000',fulfillment:'delivery',address:'Địa chỉ mẫu',payment_method:method,items:[{product_id:product,quantity:1}]}})).value;
  const order=async id=>(await smw('/orders')).value.find(o=>o.id===id);
  const stock=async(product=3)=>{const [[r]]=await db.execute('SELECT quantity,reserved,blocked FROM inventory WHERE store_id=1 AND product_id=?',[product]);return r;};
  const patch=(id,body,status=200)=>smw('/manager/orders/'+id,{method:'PATCH',body,status});
  const request=(id,status=201)=>call('/api/orders/'+id+'/requests',{method:'POST',cookie:customer,body:{type:'cancel',reason:'Khách đổi nhu cầu'},status});
  const confirm=(id,status=200)=>smw('/manager/orders/'+id+'/confirm-cancel',{method:'POST',body:{},status});
  const pay=id=>call('/api/orders/'+id+'/pay-simulate',{cookie:customer,method:'POST',body:{outcome:'success'}});

  await t.test('Quản lý huỷ trước xác nhận; giải phóng Reserved, không lặp hoàn tồn',async()=>{
   const before=await stock(),o=await create();assert.equal((await stock()).reserved,before.reserved+1);
   await smw('/manager/orders/'+o.id+'/cancel',{method:'POST',body:{reason:'Cửa hàng không thể đáp ứng'}});
   assert.equal((await order(o.id)).status,'cancelled');assert.deepEqual(await stock(),before);
   await smw('/manager/orders/'+o.id+'/cancel',{method:'POST',body:{reason:'Lặp'},status:409});assert.deepEqual(await stock(),before);
  });
  await t.test('Sau xác nhận: không huỷ trực tiếp; khách yêu cầu chuyển Chờ huỷ và khoá mọi thao tác',async()=>{
   const before=await stock(),o=await create('card');await pay(o.id);await patch(o.id,{staff_id:2,status:'confirmed'});
   assert.equal((await stock()).quantity,before.quantity-1);
   await smw('/manager/orders/'+o.id+'/cancel',{method:'POST',body:{reason:'Không có yêu cầu khách'},status:409});
   await request(o.id);assert.equal((await order(o.id)).status,'cancel_pending');
   await request(o.id,409);await patch(o.id,{status:'received'},409);await patch(o.id,{staff_id:2},409);await patch(o.id,{payment_status:'paid'},409);
   await call('/api/manager/orders/'+o.id+'/confirm-cancel',{method:'POST',body:{},cookie:managerOther,status:404});
   await confirm(o.id);const done=await order(o.id);assert.equal(done.status,'cancelled');assert.equal(done.payment_status,'refunded');assert.equal(done.requests[0].status,'approved');
   await confirm(o.id,409);assert.deepEqual(await stock(),before);
   const [[refunds]]=await db.query("SELECT COUNT(*) n FROM payment_records WHERE order_id=? AND result='refund'",[o.id]);assert.equal(refunds.n,1);
   const [[commissions]]=await db.query('SELECT COUNT(*) n FROM commission_sales WHERE order_id=?',[o.id]);assert.equal(commissions.n,0);
  });
  await t.test('Yêu cầu trước xác nhận; quản lý chỉ xác nhận một lần; khách khác không truy cập được',async()=>{
   const before=await stock(),o=await create();
   await call('/api/orders/'+o.id+'/requests',{method:'POST',cookie:other,body:{type:'cancel',reason:'Sai khách'},status:404});
   await request(o.id);await patch(o.id,{staff_id:2,status:'confirmed'},409);await confirm(o.id);assert.deepEqual(await stock(),before);
  });
  await t.test('Trả trước Received vẫn yêu cầu huỷ; COD Received và Finished bị chặn',async()=>{
   const o=await create('bank_transfer');await pay(o.id);await patch(o.id,{staff_id:2,status:'confirmed'});await patch(o.id,{status:'received'});await request(o.id);await confirm(o.id);
   const cod=await create();await patch(cod.id,{staff_id:2,status:'confirmed'});await patch(cod.id,{status:'received'});await request(cod.id,409);await patch(cod.id,{status:'completed'},400);
   await patch(cod.id,{payment_status:'paid',status:'completed'});assert.equal((await order(cod.id)).status,'completed');await request(cod.id,409);
   const [[r]]=await db.query('SELECT COUNT(*) n FROM commission_sales WHERE order_id=?',[cod.id]);assert.equal(r.n,1);
  });
  await t.test('Cạnh tranh giữ tồn: chỉ một giao dịch được mua sản phẩm cuối',async()=>{
   await db.query('UPDATE inventory SET quantity=1,reserved=0,blocked=0 WHERE store_id=1 AND product_id=8');
   const body={store_id:1,customer_name:'Khách cuối',phone:'0900000000',fulfillment:'pickup',payment_method:'cash',items:[{product_id:8,quantity:1}]};
   const results=await Promise.all([1,2].map(()=>fetch('http://127.0.0.1:44181/api/orders',{method:'POST',headers:{'Content-Type':'application/json',Cookie:customer},body:JSON.stringify(body)})));
   assert.deepEqual(results.map(r=>r.status).sort(),[201,409]);const s=await stock(8);assert.equal(s.quantity-s.reserved-s.blocked,0);
   const successful=await results.find(r=>r.status===201).json();await request(successful.id);await confirm(successful.id);
  });
  await t.test('SMA báo giá dùng chung; offline xuất hiện tại SMW, doanh thu/KPI chỉ ghi khi Finished',async()=>{
   const before=await stock(),workspace=(await sma('/workspace')).value;
   assert.equal(workspace.store.id,1);assert.ok(workspace.products.every(p=>p.on_hand!==undefined));
   const sale={customer_name:'Khách tại quầy',phone:'0900000000',payment_method:'card',simulation:'success',items:[{product_id:3,quantity:1}]};
   const quote=(await sma('/quote',{method:'POST',body:sale})).value;
   await sma('/orders',{method:'POST',body:{...sale,simulation:'failure'},status:400});
   await sma('/orders',{method:'POST',body:{...sale,expected_total:1},status:409});
   const o=(await sma('/orders',{method:'POST',body:{...sale,expected_total:quote.total},status:200})).value;
   let full=await order(o.id);assert.equal(full.channel,'offline');assert.equal(full.status,'confirmed');assert.equal(full.staff_id,2);assert.equal(full.total,quote.total);
   assert.equal((await stock()).quantity,before.quantity-1);
   const [[pending]]=await db.query('SELECT COUNT(*) n FROM commission_sales WHERE order_id=?',[o.id]);assert.equal(pending.n,0);
   const cost=full.items[0].unit_cost;await db.query('UPDATE products SET average_cost=1 WHERE id=3');
   await patch(o.id,{status:'received'});await patch(o.id,{status:'completed'});await patch(o.id,{status:'completed'},409);
   full=await order(o.id);assert.equal(full.items[0].unit_cost,cost);assert.equal((await stock()).quantity,before.quantity-1);
   assert.ok((await sma('/workspace')).value.orders.some(x=>x.id===o.id&&x.status==='completed'));
  });
  await t.test('Khuyến mãi cửa hàng, trường học/hạng/SKU và cộng dồn được lưu',async()=>{
   const body={code:'V08LOCAL',name:'Ưu đãi thử',percent:12,min_total:0,max_discount:1000000,starts_at:'2020-01-01',ends_at:'2099-12-31',school:'Trường mẫu',member_tier:'Gold',skus:['RAM-C32'],stackable:true,priority_order:5};
   await smw('/manager/promotions',{method:'POST',body});
   const local=(await smw('/manager/data')).value.promotions.find(p=>p.code===body.code);assert.equal(local.school,body.school);assert.equal(local.member_tier,'Gold');assert.deepEqual(local.skus,body.skus);assert.equal(local.stackable,1);
   await sma('/quote',{method:'POST',body:{items:[{product_id:3,quantity:1}],promo_code:'V08LOCAL'},status:400});
  });
  await t.test('BMW/IMW là placeholder, đổi/trả bị bỏ, báo cáo xuất được và migration giữ dữ liệu',async()=>{
   for(const path of ['/manager/warehouse-requests']){const r=await smw(path,{status:501});assert.equal(r.value.error,'PEGASUS đang phát triển');}
   for(const path of ['/manager/staff','/manager/staff/2/target','/manager/staff/2/account'])await smw(path,{method:'POST',body:{},status:501});
   await smw('/manager/orders/1/returns',{method:'POST',body:{},status:410});
   const report=(await smw('/manager/reports?from=2026-01-01&to=2099-12-31')).value;
   assert.ok(report.details.every(d=>d.kpi_basis==='personal_revenue'));
   assert.ok(report.details.some(d=>d.kind==='manager'&&d.target===100000000));
   assert.equal(report.quarters.length,4);
   assert.equal(report.quarters.flatMap(q=>q.months).reduce((sum,m)=>sum+m.revenue,0),report.summary.revenue);
   for(const type of ['csv','xlsx','pdf']){const r=await fetch('http://127.0.0.1:44182/api/manager/reports/'+type+'?from=2026-01-01&to=2026-12-31',{headers:{Cookie:manager}});assert.equal(r.status,200);const b=Buffer.from(await r.arrayBuffer());assert.ok(b.length>100);if(type==='pdf')assert.equal(b.subarray(0,4).toString(),'%PDF');if(type==='xlsx')assert.equal(b.subarray(0,2).toString(),'PK');}
   const [[before]]=await db.query('SELECT COUNT(*) n FROM orders');command('scripts/setup-db.js');const [[after]]=await db.query('SELECT COUNT(*) n FROM orders');assert.equal(after.n,before.n);
  });
 }finally{
  await Promise.all(children.filter(p=>p.exitCode===null).map(p=>new Promise(resolve=>{p.once('exit',resolve);p.kill();})));
  if(db)await db.end();
  const admin=await mysql.createConnection({...config,database:undefined});
  try{await admin.query('DROP DATABASE IF EXISTS '+admin.escapeId(database));}finally{await admin.end();}
 }
});
