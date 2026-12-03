import {rows} from './db.js';
import {check} from './domain.js';
import {commissionReport} from './commissions.js';
import {pdf} from './report-pdf.js';
import {workbook} from '../../SMW/report-xlsx.mjs';

export function registerStoreReports({route,manager}){
 async function report(req,res){
  const u=manager(req),from=req.query.from||new Date().toLocaleDateString('en-CA').slice(0,7)+'-01',to=req.query.to||new Date().toLocaleDateString('en-CA');
  const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
  check(valid(from)&&valid(to)&&from<=to,'Khoảng ngày không hợp lệ');
  const [store]=await rows('SELECT name FROM stores WHERE id=?',[u.store_id]);
  const [counts]=await rows("SELECT COUNT(*) orders_count,COALESCE(SUM(status='pending'),0) pending_count,COALESCE(SUM(status='cancel_pending'),0) cancel_pending_count FROM orders WHERE store_id=? AND created_at>=? AND created_at<DATE_ADD(?,INTERVAL 1 DAY)",[u.store_id,from,to]);
  const source=await rows("SELECT o.id,o.code,o.channel,o.customer_name,o.completed_at,o.total-o.refund_total revenue,SUM(i.quantity*i.unit_cost) cogs,SUM(i.unit_cost IS NULL) missing_cost FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.store_id=? AND o.status='completed' AND o.completed_at>=? AND o.completed_at<DATE_ADD(?,INTERVAL 1 DAY) GROUP BY o.id ORDER BY o.completed_at,o.id",[u.store_id,from,to]);
  const summary={...counts,revenue:0,online_revenue:0,offline_revenue:0,cogs:0,missing_cost:0};const days={};
  for(const o of source){summary.revenue+=o.revenue;summary[o.channel==='offline'?'offline_revenue':'online_revenue']+=o.revenue;summary.cogs+=Number(o.cogs||0);summary.missing_cost+=o.missing_cost;const day=String(o.completed_at).slice(0,10);days[day]=(days[day]||0)+o.revenue;}
  summary.gross_profit=summary.missing_cost?null:summary.revenue-summary.cogs;
  const commissions=await commissionReport(u.store_id,from,to);
  const daily=Object.entries(days).map(([day,revenue])=>({day,revenue}));
  const year=from.slice(0,4);
  const yearly=await rows("SELECT DATE_FORMAT(completed_at,'%Y-%m') month,SUM(total-refund_total) revenue FROM orders WHERE store_id=? AND status='completed' AND completed_at>=? AND completed_at<DATE_ADD(?,INTERVAL 1 YEAR) GROUP BY month ORDER BY month",[u.store_id,year+'-01-01',year+'-01-01']);
  const quarters=[0,1,2,3].map(q=>({quarter:q+1,months:[1,2,3].map(i=>{const month=year+'-'+String(q*3+i).padStart(2,'0');return {month,revenue:Number(yearly.find(m=>m.month===month)?.revenue||0)};})}));
  const sheets=[{name:'Thông tin',rows:[['Thuộc tính','Giá trị'],['Cửa hàng',store.name],['StoreID',u.store_id],['Từ ngày',from],['Đến ngày',to],['Múi giờ','Asia/Ho_Chi_Minh'],['Cơ sở','Bill Finished sau giảm giá; không VAT/phí giao hàng']]},
   {name:'Tổng hợp',rows:[['Chỉ tiêu','VND'],['Doanh thu thuần',summary.revenue],['Online',summary.online_revenue],['Offline',summary.offline_revenue],['Giá vốn',summary.missing_cost?'Thiếu snapshot':summary.cogs],['Lợi nhuận gộp',summary.gross_profit??'Chưa đủ giá vốn']]},
   {name:'Đơn nguồn',rows:[['Mã đơn','Kênh','Ngày hoàn tất','Doanh thu thuần','Giá vốn'],...source.map(o=>[o.code,o.channel,o.completed_at,o.revenue,o.missing_cost?'Thiếu snapshot':o.cogs])]},
   {name:'KPI và hoa hồng',rows:[['Kỳ','Nhân viên','Số bill','Doanh số cá nhân','Chỉ tiêu','Hoa hồng'],...commissions.details.map(d=>[d.period,d.name,d.orders_count,d.actual,d.target,d.commission])]},
   {name:'Theo ngày',rows:[['Ngày','Doanh thu'],...daily.map(d=>[d.day,d.revenue])]}];
  if(req.path.endsWith('/xlsx'))return res.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').attachment('Pegasus-SMW.xlsx').send(workbook(sheets));
  if(req.path.endsWith('/csv')){const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'").replaceAll('"','""')+'"';return res.type('text/csv; charset=utf-8').attachment('Pegasus-SMW.csv').send('\ufeff'+sheets.flatMap(s=>[[s.name],...s.rows,[]]).map(r=>r.map(cell).join(',')).join('\r\n'));}
  if(req.path.endsWith('/pdf'))return res.type('pdf').attachment('Pegasus-SMW.pdf').send(await pdf('PEGASUS · BÁO CÁO CỬA HÀNG',sheets.map(s=>[s.name,s.rows])));
  res.json({summary,...commissions,daily,year,quarters});
 }
 for(const suffix of ['','/csv','/xlsx','/pdf'])route('get','/api/manager/reports'+suffix,report);
}
