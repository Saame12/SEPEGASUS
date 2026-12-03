import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {createBridge} from '../server/bridge-core.mjs';
import {createLive} from '../src/data.mjs';

test('mobile adapter uses employee sessions, shared quotes and orders without stock write routes',async()=>{
  const calls=[];
  const cookie='v0sid_employee='+'a'.repeat(64);
  const upstream=createServer(async(req,res)=>{
    let text='';for await(const chunk of req)text+=chunk;
    const body=text?JSON.parse(text):{};
    calls.push({url:req.url,scope:req.headers['x-session-scope'],cookie:req.headers.cookie,body});
    res.setHeader('Content-Type','application/json');
    if(req.url==='/api/auth/login'){
      res.setHeader('Set-Cookie',cookie+'; HttpOnly');
      res.end(JSON.stringify({role:body.email==='manager@test'?'manager':'employee'}));return;
    }
    if(req.headers.cookie!==cookie){res.statusCode=401;res.end('{"error":"No employee session"}');return;}
    const value={
      '/api/employee/data':{staff:{id:2,name:'Nhân viên'},store:{id:1},commission:[],orders:[{id:8,code:'ONLINE-ASSIGNED',channel:'online',items:[]}]},
      '/api/catalog?store=1':{products:[{id:3,sku:'RAM',quantity:4,price:100}],promotions:[{code:'POS',channel:'offline'},{code:'WEB',channel:'online'}]},
      '/api/employee/orders/quote':{total:100,subtotal:100,discount:0},
      '/api/employee/orders':{id:9,code:'POS-9',total:100},
      '/api/auth/logout':{ok:true}
    }[req.url];
    res.end(JSON.stringify(value||{}));
  });
  upstream.listen(0,'127.0.0.1');await once(upstream,'listening');
  const bridge=createBridge('http://127.0.0.1:'+upstream.address().port);
  bridge.listen(0,'127.0.0.1');await once(bridge,'listening');
  const base='http://127.0.0.1:'+bridge.address().port,app=createLive(base);
  try{
    assert.equal((await (await fetch(base+'/health')).json()).service,'sma-bridge');
    await assert.rejects(app.load(),e=>e.status===401);
    await assert.rejects(app.login('manager@test','test'),e=>e.status===403);
    await app.login('staff@test','test');
    const data=await app.load();
    assert.equal(data.orders[0].code,'ONLINE-ASSIGNED');
    assert.deepEqual(data.promotions.map(p=>p.code),['POS']);
    const sale={cart:{3:1},form:{customer_name:'Khách',phone:'0900000000',payment_method:'card',simulation:'success'},promoCode:''};
    assert.equal((await app.quote(sale)).total,100);
    await assert.rejects(app.submit({...sale,form:{...sale.form,simulation:'failure'}}),e=>e.status===400);
    assert.equal(calls.filter(c=>c.url==='/api/employee/orders').length,0);
    assert.equal((await app.submit({...sale,expectedTotal:100})).code,'POS-9');
    const submitted=calls.find(c=>c.url==='/api/employee/orders');
    assert.deepEqual(submitted.body.items,[{product_id:3,quantity:1}]);
    assert.equal(submitted.body.expected_total,100);
    assert.equal(submitted.body.simulation,undefined);
    assert.ok(calls.every(c=>c.scope==='employee'));
    assert.equal((await fetch(base+'/inventory',{method:'POST'})).status,404);
    await app.logout();await assert.rejects(app.load(),e=>e.status===401);
  }finally{
    bridge.closeAllConnections();upstream.closeAllConnections();
    await Promise.all([new Promise(r=>bridge.close(r)),new Promise(r=>upstream.close(r))]);
  }
});
