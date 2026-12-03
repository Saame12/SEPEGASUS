import {rows} from './db.js';
import {check,integer} from './domain.js';
import {calculateDiscount} from './promotions.js';

export async function quoteOffline(db,user,input,profile){
 check(Array.isArray(input.items)&&input.items.length>0&&input.items.length<=30,'Danh sách hàng không hợp lệ');
 const merged=new Map();
 for(const i of input.items){const id=integer(i.product_id),qty=integer(i.quantity,1,100);merged.set(id,(merged.get(id)||0)+qty);}
 const lines=[];
 for(const [id,q] of [...merged].sort((a,b)=>a[0]-b[0])){
  integer(q,1,100);
  const [p]=await rows('SELECT p.*,i.quantity-i.reserved-i.blocked AS quantity FROM products p JOIN inventory i ON i.product_id=p.id WHERE p.id=? AND p.active=1 AND i.store_id=?',[id,user.store_id],db);
  check(p&&p.quantity>=q,'Tạm hết hàng: '+(p?.name||id),409);lines.push({...p,q});
 }
 const subtotal=lines.reduce((sum,l)=>sum+l.price*l.q,0);
 const {discount,snapshot}=await calculateDiscount(db,{store:user.store_id,channel:'offline',customer:{...profile,tier:input.member_tier||''},lines,code:input.promo_code||null,manualEligibility:input.eligibility_confirmed===true});
 return {subtotal,discount,total:subtotal-discount,promotions:snapshot.applied.map(p=>({code:p.code,amount:p.amount}))};
}
