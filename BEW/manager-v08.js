import {$,esc,money,date,label,api,toast,button,field,select,modal,formDialog,login,table,orderDetail,orderStatusLabel} from './client.js';
let user,data,orders=[],report,page=location.hash.slice(1)||'dashboard';
let from=new Date().toLocaleDateString('en-CA').slice(0,7)+'-01',to=new Date().toLocaleDateString('en-CA');
let selectedPeriod='month';
let inventoryQuery='',inventoryLow=false;
const promotionFilters={query:'',scope:'all',status:'all'};
const pages={dashboard:'Tổng quan cửa hàng',orders:'Đơn hàng',requests:'Yêu cầu huỷ',inventory:'Tồn kho',staff:'Nhân viên & KPI',promotions:'Khuyến mãi',reports:'Báo cáo cửa hàng',supply:'Bổ sung hàng · IMW',business:'Quản trị chuỗi · BMW'};
const paths={home:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',order:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 9h6m-6 4h6m-6 4h4M9 4V2m6 2V2"/>',box:'<path d="m3 7 9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7 5l10 4"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2m2-15a3 3 0 0 1 0 6m1 3a4 4 0 0 1 3 4v2"/>',tag:'<path d="M3 4h8l10 10-7 7L3 10V4Z"/><circle cx="7.5" cy="8" r="1"/>',report:'<path d="M3 3v18h18M8 16v-3m5 3V9m5 7V5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',money:'<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.1m12 0h.1"/>',growth:'<path d="m3 17 6-6 4 4 8-9m-5 0h5v6"/>',online:'<path d="M3 4h2l3 12h10l3-8H6"/><circle cx="9" cy="20" r="1"/><circle cx="18" cy="20" r="1"/>',alert:'<path d="M12 3 2.5 20h19L12 3Zm0 6v5m0 3h.01"/>',chevron:'<path d="m9 6 6 6-6 6"/>',store:'<path d="M3 10h18l-2-6H5l-2 6Zm1 0v10h16V10M9 20v-6h6v6"/>'};
const icon=name=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
const pageIcons={dashboard:'home',orders:'order',requests:'clock',inventory:'box',staff:'users',promotions:'tag',reports:'report',supply:'box',business:'store'};
const waiting=o=>['cancel_pending','cancelling'].includes(o.status);
const closed=o=>['completed','cancelled','returned'].includes(o.status);
const next=o=>({pending:'confirmed',confirmed:'received',processing:'received',ready:'received',shipping:'received',received:'completed'})[o.status];
const development=description=>`<section class="development"><h2>${esc(description)}</h2><strong>PEGASUS đang phát triển</strong><p>Chức năng sẽ được kết nối khi phân hệ tương ứng sẵn sàng.</p></section>`;
async function refresh(){
 user=await api('/me');
 document.body.dataset.auth=user?'signed-in':'guest';
 if(!user){data=null;orders=[];renderLogin();return;}
 if(user.role!=='manager')throw Error('Cần tài khoản quản lý cửa hàng');
 [data,orders,report]=await Promise.all([api('/manager/data'),api('/orders'),api('/manager/reports?from='+from+'&to='+to)]);
 $('.who').textContent=user.name;$('#store-name').textContent=data.store.name;$('#store-id').textContent='Mã cửa hàng · '+data.store.id;
 $('#manager-avatar').textContent=user.name.trim().split(/\s+/).slice(-2).map(x=>x[0]).join('').toUpperCase();
 $('#today').textContent=new Date().toLocaleDateString('vi-VN',{weekday:'long',day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'});
 if(!pages[page])page='dashboard';
 $('#nav').innerHTML='<div class="nav-title">Cửa hàng</div>'+Object.entries(pages).map(([id,title])=>`<a href="#${id}" data-page="${id}">${icon(pageIcons[id])}<span>${esc(title)}</span>${id==='requests'&&orders.some(waiting)?'<b class="nav-count">'+orders.filter(waiting).length+'</b>':''}</a>`).join('');render();
}
function renderLogin(){
 $('#nav').innerHTML='';$('.who').textContent='Chưa đăng nhập';
 $('#view').innerHTML='<section class="panel login-panel"><div class="brand-mark">'+icon('store')+'</div><h1>Quản lý cửa hàng</h1><p class="mu">Đăng nhập để tiếp tục quản lý cửa hàng Pegasus.</p><form id="manager-login" class="live-form">'+field('email','Email đăng nhập','','email','autocomplete="username"')+field('password','Mật khẩu','','password','autocomplete="current-password"')+'<p class="form-error" role="alert"></p><button class="btn pri" type="submit">Đăng nhập</button></form><p class="form-note">Đơn online và tại quầy · Theo dõi tồn kho, KPI và doanh thu.</p></section>';
 $('#manager-login').onsubmit=async e=>{e.preventDefault();const form=e.currentTarget,b=$('[type=submit]',form);b.disabled=true;try{await api('/auth/login','POST',Object.fromEntries(new FormData(form)));await refresh();}catch(error){$('.form-error',form).textContent=error.message;}finally{b.disabled=false;}};
}
function render(){
 if(!data)return;$('#ttl').textContent=pages[page];$('#breadcrumb-title').textContent=pages[page];$('#page-subtitle').textContent=data.store.name+' · Hoạt động bán hàng và tồn kho';document.querySelectorAll('[data-page]').forEach(a=>{const active=a.dataset.page===page;a.classList.toggle('on',active);if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
 ({dashboard:renderDashboard,reports:renderReport,orders:renderOrders,requests:renderRequests,inventory:renderInventory,staff:renderStaff,promotions:renderPromotions,
 supply:()=>$('#view').innerHTML=development('Bổ sung và cấp hàng từ IMW'),business:()=>$('#view').innerHTML=development('Danh mục, chi nhánh, nhân sự và chỉ tiêu từ BMW')})[page]();
}
function revenueChart({startDate=from,endDate=to,daily=report.daily,total=report.summary.revenue,title,forceMonthly=false}={}){
 const start=new Date(startDate+'T00:00:00Z'),end=new Date(endDate+'T00:00:00Z');
 const monthly=forceMonthly||(end-start)>62*86400000;
 const series=new Map();
 for(const d of daily){const key=monthly?d.day.slice(0,7):d.day;series.set(key,(series.get(key)||0)+Number(d.revenue));}
 const labels=[];
 if(monthly)start.setUTCDate(1);
 for(let cursor=new Date(start),i=0;cursor<=end&&i<366;i++){
  labels.push(cursor.toISOString().slice(0,monthly?7:10));
  if(monthly)cursor.setUTCMonth(cursor.getUTCMonth()+1);else cursor.setUTCDate(cursor.getUTCDate()+1);
 }
 const values=labels.map(key=>series.get(key)||0),maximum=Math.max(1000000,...values);
 const x=i=>55+i*540/Math.max(1,values.length-1),y=v=>168-v/maximum*125;
 const points=values.map((v,i)=>x(i)+','+y(v)).join(' ');
 const axis=[0,.25,.5,.75,1].map(n=>'<path d="M54 '+y(maximum*n)+'H600" stroke="#e8edf4"/><text x="46" y="'+(y(maximum*n)+4)+'" text-anchor="end">'+Number(maximum*n/1e6).toLocaleString('vi-VN',{maximumFractionDigits:1})+' tr</text>').join('');
 const ticks=labels.map((key,i)=>i%Math.max(1,Math.ceil(labels.length/7))===0||i===labels.length-1?'<text x="'+x(i)+'" y="190" text-anchor="middle">'+(monthly?'T'+Number(key.slice(5)):key.slice(8)+'/'+Number(key.slice(5,7)))+'</text>':'').join('');
 const chartTitle=title||'Doanh thu theo '+(monthly?'tháng':'ngày');
 return '<article class="panel revenue-panel"><div class="panel-head"><div><h2>'+esc(chartTitle)+'</h2><p>'+money(total)+' · Online và tại quầy</p></div><span class="chart-key"><span class="dot"></span> Doanh thu</span></div><div class="chart"><svg viewBox="0 22 625 180" role="img" aria-label="'+esc(chartTitle)+', tổng '+money(total)+'">'+axis+(values.length?'<polygon points="'+x(0)+',168 '+points+' '+x(values.length-1)+',168" fill="#f4ba66" fill-opacity=".18"/><polyline points="'+points+'" fill="none" stroke="#b96d16" stroke-width="2.5" stroke-linejoin="round"/>'+values.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3" fill="#b96d16"><title>'+labels[i]+': '+money(v)+'</title></circle>').join(''):'')+ticks+'</svg></div>'+(!total?'<p class="chart-empty">Chưa có doanh thu trong kỳ này.</p>':'')+'</article>';
}
function quarterCharts(){
 const year=report.year||from.slice(0,4),selected=Math.ceil(Number(from.slice(5,7))/3);
 return '<section class="quarter-section" aria-label="Biểu đồ doanh thu bốn quý"><div class="section-heading"><h2>Doanh thu từng quý / '+esc(year)+'</h2><p>Mỗi biểu đồ thể hiện ba tháng của một quý.'+(selectedPeriod==='quarter'?' Quý đang chọn được đánh dấu.':'')+'</p></div><div class="quarter-grid">'+(report.quarters||[]).map(q=>{
  const active=selectedPeriod==='quarter'&&q.quarter===selected;
  const startDate=q.months[0].month+'-01',endDate=q.months[2].month+'-01';
  return '<div class="quarter-graph '+(active?'selected-quarter':'')+'" data-quarter="'+q.quarter+'"'+(active?' aria-label="Quý đang chọn"':'')+'>'+revenueChart({startDate,endDate,daily:q.months.map(m=>({day:m.month+'-01',revenue:m.revenue})),total:q.months.reduce((sum,m)=>sum+Number(m.revenue),0),title:'Quý '+q.quarter+'/'+year,forceMonthly:true})+'</div>';
 }).join('')+'</div></section>';
}
function renderDashboard(){
 const s=report.summary;
 const metrics=[['Doanh thu thuần',money(s.revenue),'Sau giảm giá, không VAT/phí giao hàng','money','amber'],['Lợi nhuận gộp',s.missing_cost?'Chưa đủ giá vốn':money(s.gross_profit),s.missing_cost?'Có dòng lịch sử thiếu snapshot giá vốn':'Doanh thu thuần trừ giá vốn','growth','green'],['Đơn hoàn tất',orders.filter(o=>o.status==='completed'&&String(o.completed_at).slice(0,10)>=from&&String(o.completed_at).slice(0,10)<=to).length,'Online và tại quầy trong kỳ','order','blue'],['Doanh thu online',money(s.online_revenue),'Tại quầy: '+money(s.offline_revenue),'online','violet']];
 const queue=[['Đơn chờ xác nhận',orders.filter(o=>o.status==='pending').length,'order','blue','orders'],['Yêu cầu chờ huỷ',orders.filter(waiting).length,'clock','amber','requests'],['SKU cần bổ sung',data.inventory.filter(i=>i.quantity<=i.minimum).length,'box','violet','inventory']];
 $('#view').innerHTML='<div class="dashboard-tools"><div class="controls"><div class="period" aria-label="Kỳ tổng quan">'+[['day','Ngày'],['month','Tháng'],['quarter','Quý'],['year','Năm']].map(([key,text])=>'<button type="button" data-action="period" data-id="'+key+'" aria-pressed="'+(selectedPeriod===key)+'">'+text+'</button>').join('')+'</div><input id="dashboard-month" type="month" value="'+from.slice(0,7)+'" aria-label="Tháng tổng quan"></div><div class="actions">'+button('Báo cáo chi tiết','open-page','reports')+button('Xuất PDF','export-pdf','','pri')+'</div></div><div class="report-context"><strong>'+esc(from.split('-').reverse().join('/'))+' – '+esc(to.split('-').reverse().join('/'))+'</strong><span>Đơn hoàn tất · Giờ Việt Nam · Chưa trừ chi phí vận hành</span></div><div class="stats">'+metrics.map(([text,value,note,symbol,color])=>'<article class="panel metric"><div class="metric-top">'+text+'<span class="icon '+color+'">'+icon(symbol)+'</span></div><strong>'+value+'</strong><small>'+note+'</small></article>').join('')+'</div><div class="insights">'+revenueChart()+'<article class="panel"><div class="panel-head"><h2>Cần xử lý</h2></div><div class="queue">'+queue.map(([text,count,symbol,color,target])=>'<button type="button" data-action="open-page" data-id="'+target+'"><span class="icon '+color+'">'+icon(symbol)+'</span><span>'+text+'</span><b>'+count+'</b>'+icon('chevron')+'</button>').join('')+'</div></article></div><section class="panel recent-orders"><div class="panel-head"><div><h2>Đơn hàng gần đây</h2><p>Đơn Online và tại quầy của cửa hàng</p></div>'+button('Xem tất cả','open-page','orders')+'</div>'+table(['Mã đơn / ngày tạo','Khách hàng','Kênh bán','Trạng thái','Tổng tiền',''],orders.slice(0,5).map(o=>['<strong>'+esc(o.code)+'</strong><small>'+date(o.created_at)+'</small>',esc(o.customer_name),o.channel==='offline'?'Tại quầy':'Online','<span class="tag '+o.status+'">'+esc(orderStatusLabel(o))+'</span>','<span class="money">'+money(o.total)+'</span>',button('Chi tiết','order',o.id)]))+'</section>';
 if(['quarter','year'].includes(selectedPeriod))$('#view .recent-orders').insertAdjacentHTML('beforebegin',quarterCharts());
 const monthPicker=$('#dashboard-month');
 if(selectedPeriod==='quarter'||selectedPeriod==='year'){
  monthPicker.outerHTML=(selectedPeriod==='quarter'?'<select id="dashboard-quarter" aria-label="Chọn quý">'+[1,2,3,4].map(q=>'<option value="'+q+'" '+(q===Math.ceil(Number(from.slice(5,7))/3)?'selected':'')+'>Quý '+q+'</option>').join('')+'</select>':'')+'<input id="dashboard-year" type="number" min="2000" max="2099" step="1" value="'+from.slice(0,4)+'" aria-label="Chọn năm">';
  const update=()=>{const y=$('#dashboard-year');if(y.checkValidity()&&/^[0-9]{4}$/.test(y.value)){const month=selectedPeriod==='quarter'?String((Number($('#dashboard-quarter').value)-1)*3+1).padStart(2,'0'):'01';setPeriod(selectedPeriod,y.value+'-'+month+'-01').catch(e=>toast(e.message));}};
  $('#dashboard-year').oninput=update;if($('#dashboard-quarter'))$('#dashboard-quarter').onchange=update;
 }else if(selectedPeriod==='day'){
  monthPicker.outerHTML='<input id="dashboard-date" type="date" value="'+from+'" aria-label="Chọn ngày tổng quan">';
  $('#dashboard-date').onchange=e=>{if(e.target.value)setPeriod('day',e.target.value).catch(e=>toast(e.message));};
 }else monthPicker.onchange=e=>{if(e.target.value)setPeriod('month',e.target.value+'-01').catch(e=>toast(e.message));};
}
async function setPeriod(kind,anchor=to){
 const now=new Date(anchor+'T12:00:00'),m=kind==='year'?0:kind==='quarter'?Math.floor(now.getMonth()/3)*3:now.getMonth();
 selectedPeriod=kind;from=(kind==='day'?now:new Date(now.getFullYear(),m,1)).toLocaleDateString('en-CA');to=(kind==='day'?now:new Date(now.getFullYear(),m+(kind==='year'?12:kind==='quarter'?3:1),0)).toLocaleDateString('en-CA');await refresh();
}
function renderReport(){
 const s=report.summary;
 $('#view').innerHTML='<p class="page-intro">Doanh thu Online + Offline theo ngày hoàn tất. KPI cá nhân tính riêng cho từng người phụ trách.</p><form id="report-filter" class="bar">'+field('from','Từ ngày',from,'date')+field('to','Đến ngày',to,'date')+'<button class="btn pri">Xem báo cáo</button><select id="report-period" aria-label="Kỳ báo cáo"><option value="">Chọn kỳ</option><option value="day">Hôm nay</option><option value="month">Tháng này</option><option value="quarter">Quý này</option><option value="year">Năm nay</option></select>'+button('Xuất CSV','export-csv')+button('Xuất Excel','export-xlsx')+button('Xuất PDF','export-pdf')+'</form><div class="kpis">'+[
 ['Doanh thu thuần',money(s.revenue)],['Giá vốn',s.missing_cost?'Thiếu snapshot':money(s.cogs)],['Lợi nhuận gộp',s.missing_cost?'Chưa đủ giá vốn':money(s.gross_profit)],['Chờ huỷ',orders.filter(waiting).length]
 ].map(([t,v])=>`<article class="kpi"><small>${t}</small><b>${v}</b></article>`).join('')+'</div><p class="mu">Online: '+money(s.online_revenue)+' · Tại quầy: '+money(s.offline_revenue)+'. Doanh thu sau giảm giá, không gồm VAT/phí giao hàng. '+(s.missing_cost?'Có '+s.missing_cost+' dòng lịch sử thiếu giá vốn; chưa thể xác định lợi nhuận gộp đầy đủ.':'Giá vốn lấy từ snapshot khi xác nhận đơn.')+'</p><h2>KPI & hoa hồng theo tháng</h2>'+table(['Kỳ / nhân sự','Bill','Doanh số cá nhân','Mục tiêu tháng','Hoàn thành','Hoa hồng'],report.details.map(d=>[esc(d.period.slice(0,7))+'<br>'+esc(d.name),d.orders_count,money(d.actual),money(d.target),Math.round(d.ratio*100)+'%',money(d.commission)]))+'<p class="mu">Nhân viên: 150 triệu/tháng; quản lý: 100 triệu/tháng. Bill Finished mới ghi nhận KPI. Mức cơ sở 5%; hoa hồng theo ba ngưỡng của báo cáo.</p><h2>Doanh thu theo ngày</h2>'+table(['Ngày','Doanh thu thuần'],report.daily.map(d=>[esc(d.day),money(d.revenue)]));
 $('#view').insertAdjacentHTML('beforeend',quarterCharts());
 $('#report-filter').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.currentTarget);from=f.get('from');to=f.get('to');selectedPeriod='custom';await refresh().catch(e=>toast(e.message));};
 $('#report-period').onchange=async e=>{const now=new Date(),kind=e.target.value;if(!kind)return;selectedPeriod=kind;const m=kind==='year'?0:kind==='quarter'?Math.floor(now.getMonth()/3)*3:now.getMonth();from=(kind==='day'?now:new Date(now.getFullYear(),m,1)).toLocaleDateString('en-CA');to=(kind==='day'?now:new Date(now.getFullYear(),m+(kind==='year'?12:kind==='quarter'?3:1),0)).toLocaleDateString('en-CA');await refresh().catch(e=>toast(e.message));};
}
function renderOrders(){
 $('#view').innerHTML='<p class="page-intro">Chờ xác nhận → Đã xác nhận → Đã nhận hàng → Hoàn tất. Sau xác nhận, quản lý chỉ được huỷ khi khách yêu cầu.</p><div class="bar"><input id="order-query" aria-label="Tìm đơn" placeholder="Mã đơn, khách hàng, điện thoại"><select id="order-channel" aria-label="Kênh bán"><option value="">Online và tại quầy</option><option value="online">Online</option><option value="offline">Tại quầy</option></select><select id="order-status" aria-label="Trạng thái"><option value="">Tất cả trạng thái</option>'+['pending','confirmed','received','completed','cancel_pending','cancelled'].map(s=>`<option value="${s}">${esc(label(s))}</option>`).join('')+'</select></div><div id="orders-table"></div>';
 const filter=()=>{const q=$('#order-query').value.toLowerCase(),s=$('#order-status').value,c=$('#order-channel').value;$('#orders-table').innerHTML=table(['Đơn / kênh','Khách hàng','Thanh toán','Trạng thái','Phụ trách','Thao tác'],orders.filter(o=>(!s||o.status===s)&&(!c||o.channel===c)&&`${o.code} ${o.customer_name} ${o.phone}`.toLowerCase().includes(q)).map(o=>[esc(o.code)+'<br><small>'+date(o.created_at)+' · '+(o.channel==='offline'?'Tại quầy':'Online')+'</small>',esc(o.customer_name)+'<br>'+esc(o.phone),money(o.total)+'<br>'+esc(label(o.payment_status)),'<span class="tag">'+esc(orderStatusLabel(o))+'</span>',esc(o.staff_name||'Chưa phân công'),button('Chi tiết','order',o.id)]));};
 $('#order-query').oninput=filter;$('#order-status').onchange=filter;$('#order-channel').onchange=filter;filter();
}
async function currentOrder(id){orders=await api('/orders');const o=orders.find(o=>o.id===Number(id));if(!o)throw Error('Không tìm thấy đơn trong cửa hàng');return o;}
async function orderView(id){
 const o=await currentOrder(id);let controls='';
 if(waiting(o))controls='<p class="warning">Khách đã yêu cầu huỷ. Các thao tác bán hàng đã khoá.</p>'+button('Xác nhận yêu cầu huỷ','confirm-cancel',o.id,'pri');
 else if(!closed(o)){const n=next(o);controls=button('Phân công người phụ trách','assign',o.id)+(o.status==='received'&&o.payment_method==='cash'&&o.payment_status==='unpaid'?button('Xác nhận đã thu tiền','paid',o.id):'')+(n?(o.status==='pending'&&o.payment_method!=='cash'&&o.payment_status!=='paid'?'<button class="btn" disabled>Chờ khách thanh toán</button>':button(({confirmed:'Xác nhận đơn',received:'Xác nhận đã nhận hàng',completed:'Hoàn tất đơn'})[n],'next',o.id,'pri')):'')+(o.status==='pending'&&o.channel==='online'?button('Huỷ đơn','cancel',o.id,'del'):'');}
 modal('Đơn hàng '+o.code,'<div data-order-view="'+o.id+'">'+orderDetail(o)+'<div class="live-actions">'+controls+'</div><p class="mu">Thanh toán/hoàn tiền mô phỏng. Giao nhận được xác minh thủ công tại cửa hàng.</p></div>');
}
function renderRequests(){
 const list=orders.flatMap(o=>(o.requests||[]).filter(r=>r.type==='cancel').map(r=>({...r,order:o})));
 $('#view').innerHTML='<p class="page-intro">Khách gửi yêu cầu → Chờ huỷ → Quản lý xác nhận → Đã huỷ. Hệ thống giải phóng giữ chỗ hoặc hoàn tồn và hoàn tiền mô phỏng đúng một lần.</p>'+table(['Đơn hàng','Khách hàng','Lý do','Trạng thái','Thao tác'],list.map(r=>[esc(r.order.code),esc(r.order.customer_name),esc(r.reason),esc(r.status==='pending'?'Chờ huỷ':label(r.status)),button('Xem đơn','order',r.order.id)+(r.status==='pending'&&waiting(r.order)?' '+button('Xác nhận yêu cầu huỷ','confirm-cancel',r.order.id,'pri'):'')]));
}
function renderInventory(){
 $('#view').innerHTML='<p class="page-intro">Khả dụng = Tồn thực tế − Giữ chỗ − Bị khoá. Mọi điều chỉnh phải có lý do và được ghi nhật ký.</p><div class="bar"><input id="inventory-query" aria-label="Tìm SKU hoặc sản phẩm" placeholder="Tìm SKU hoặc tên sản phẩm" value="'+esc(inventoryQuery)+'"><select id="inventory-filter" aria-label="Lọc tồn kho"><option value="">Tất cả tồn kho</option><option value="low" '+(inventoryLow?'selected':'')+'>Cần bổ sung</option></select></div><div id="inventory-table"></div><h2>Bổ sung hàng từ IMW</h2>'+development('Yêu cầu bổ sung hàng')+'<h2>Nhật ký tồn kho</h2>'+table(['Thời gian','Sản phẩm','Thay đổi','Người thực hiện','Lý do'],data.movements.map(m=>[date(m.created_at),esc(m.name),m.delta,esc(m.actor),esc(m.note)]));
 const filter=()=>{$('#inventory-table').innerHTML=table(['SKU / sản phẩm','Thực tế','Giữ chỗ','Bị khoá','Khả dụng','Thao tác'],data.inventory.filter(i=>(i.sku+' '+i.name).toLocaleLowerCase('vi-VN').includes(inventoryQuery.toLocaleLowerCase('vi-VN'))&&(!inventoryLow||i.quantity<=i.minimum)).map(i=>[esc(i.sku)+'<br>'+esc(i.name),i.on_hand,i.reserved,i.blocked,'<b class="'+(i.quantity<=i.minimum?'warning':'')+'">'+i.quantity+'</b>',button('Điều chỉnh','adjust',i.product_id)]));};
 $('#inventory-query').oninput=e=>{inventoryQuery=e.target.value;filter();};$('#inventory-filter').onchange=e=>{inventoryLow=e.target.value==='low';filter();};filter();
}
function renderStaff(){
 $('#view').innerHTML='<p class="page-intro">Xem nhân sự cửa hàng và kết quả cá nhân. KPI tính bằng giá trị bill sau giảm giá, trước VAT.</p>'+table(['Nhân sự','Chức vụ','Mục tiêu mặc định','Trạng thái'],data.staff.map(p=>[esc(p.name)+'<br>'+esc(p.email),esc(p.position),p.kind==='warehouse'?'Không áp dụng':money(p.kind==='manager'?100000000:150000000)+'/tháng',p.active?'Đang làm việc':'Ngừng hoạt động']))+development('Tài khoản, điều chuyển và giao chỉ tiêu từ BMW');
}
function renderPromotions(){
 $('#view').innerHTML='<p class="page-intro">Doanh nghiệp áp dụng trước cửa hàng. Ưu đãi được chọn theo điều kiện, cộng dồn và thứ tự ưu tiên.</p><div class="bar"><input id="promotion-query" aria-label="Tìm khuyến mãi" placeholder="Tìm mã hoặc tên chương trình" value="'+esc(promotionFilters.query)+'"><select id="promotion-scope" aria-label="Phạm vi khuyến mãi">'+[['all','Tất cả phạm vi'],['store','Cửa hàng'],['company','Doanh nghiệp']].map(([key,text])=>'<option value="'+key+'" '+(promotionFilters.scope===key?'selected':'')+'>'+text+'</option>').join('')+'</select><select id="promotion-status" aria-label="Trạng thái khuyến mãi">'+[['all','Tất cả trạng thái'],['active','Đang áp dụng'],['upcoming','Sắp diễn ra'],['ended','Đã kết thúc / tắt']].map(([key,text])=>'<option value="'+key+'" '+(promotionFilters.status===key?'selected':'')+'>'+text+'</option>').join('')+'</select>'+button('Tạo khuyến mãi','promo-new','','pri')+'</div><div id="promotion-cards" class="promo-grid"></div>';
 const today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
 const state=p=>!p.active||String(p.ends_at).slice(0,10)<today?'ended':String(p.starts_at).slice(0,10)>today?'upcoming':'active';
 const filter=()=>{
  const list=data.promotions.filter(p=>(p.code+' '+p.name).toLocaleLowerCase('vi-VN').includes(promotionFilters.query.toLocaleLowerCase('vi-VN'))&&(promotionFilters.scope==='all'||(p.store_id?'store':'company')===promotionFilters.scope)&&(promotionFilters.status==='all'||state(p)===promotionFilters.status));
  $('#promotion-cards').innerHTML=list.length?list.map(p=>'<article class="panel promo"><div class="controls"><span class="badge">'+(p.store_id?'Cửa hàng':'Trụ sở chính')+'</span><span class="badge '+(state(p)==='active'?'live':state(p)==='upcoming'?'alert':'')+'">'+({active:'Đang áp dụng',upcoming:'Sắp diễn ra',ended:'Đã kết thúc / tắt'})[state(p)]+'</span></div><div class="promotion-title"><h2>'+esc(p.name)+'</h2><code>'+esc(p.code)+'</code></div><div class="promo-discount">Giảm '+p.percent+'% <small>tối đa '+money(p.max_discount)+'</small></div><p>Đơn từ '+money(p.min_total)+'<br>'+esc(String(p.starts_at).slice(0,10))+' – '+esc(String(p.ends_at).slice(0,10))+'</p><p>'+esc(p.skus?.length?'SKU: '+p.skus.join(', '):'Tất cả sản phẩm')+'<br>'+(p.stackable?'Cho phép cộng dồn':'Không cộng dồn')+' · Ưu tiên '+(p.priority_order||0)+'</p><p>'+esc([p.min_age!=null?'Tuổi từ '+p.min_age:'',p.max_age!=null?'đến '+p.max_age:'',({male:'Nam',female:'Nữ',other:'Khác'})[p.gender],p.occupation,p.school,p.member_tier].filter(Boolean).join(' · ')||'Không giới hạn hồ sơ khách hàng')+'</p>'+(p.store_id?button('Chỉnh sửa','promo-edit',p.id):'<p class="form-note">Chương trình doanh nghiệp chỉ xem.<br>BMW: PEGASUS đang phát triển</p>')+'</article>').join(''):'<section class="panel empty">Không có chương trình phù hợp.</section>';
 };$('#promotion-query').oninput=e=>{promotionFilters.query=e.target.value;filter();};$('#promotion-scope').onchange=e=>{promotionFilters.scope=e.target.value;filter();};$('#promotion-status').onchange=e=>{promotionFilters.status=e.target.value;filter();};filter();
}
function promoForm(id){
 const p=data.promotions.find(p=>p.id===Number(id))||{percent:10,min_total:0,max_discount:500000,starts_at:to,ends_at:'2027-12-31',active:1};const optional=(...args)=>field(...args).replace(' required','');
 formDialog(p.id?'Sửa ưu đãi cửa hàng':'Tạo ưu đãi cửa hàng',field('code','Mã',p.code||'')+field('name','Tên chương trình',p.name||'')+field('percent','Giảm (%)',p.percent,'number','min="1" max="100"')+field('min_total','Đơn tối thiểu (VND)',p.min_total,'number','min="0"')+field('max_discount','Giảm tối đa (VND)',p.max_discount,'number','min="1"')+optional('min_age','Tuổi từ',p.min_age??'','number')+optional('max_age','Tuổi đến',p.max_age??'','number')+select('gender','Giới tính',[['','Tất cả'],['male','Nam'],['female','Nữ'],['other','Khác']],p.gender||'')+optional('occupation','Nghề nghiệp',p.occupation||'')+optional('skus','SKU áp dụng (ngăn cách dấu phẩy; trống = tất cả)',(p.skus||[]).join(', '))+optional('school','Trường học',p.school||'')+select('member_tier','Hạng thành viên',[['','Tất cả'],...['Silver','Gold','Platinum','Diamond'].map(x=>[x,x])],p.member_tier||'')+select('channel','Kênh',[['all','Tất cả'],['online','Online'],['offline','Tại quầy']],p.channel||'all')+select('stackable','Cộng dồn',[['1','Cho phép'],['0','Không']],p.stackable?'1':'0')+field('priority_order','Thứ tự ưu tiên',p.priority_order||0,'number','min="0"')+field('starts_at','Bắt đầu',String(p.starts_at).slice(0,10),'date')+field('ends_at','Kết thúc',String(p.ends_at).slice(0,10),'date')+select('active','Trạng thái',[['1','Bật'],['0','Tắt']],p.active?'1':'0'),async b=>{await api('/manager/promotions','POST',{...b,id:p.id,active:b.active==='1',stackable:b.stackable==='1',skus:b.skus.split(',').map(x=>x.trim()).filter(Boolean)});await refresh();});
}
async function exportReport(kind){
 const response=await fetch('/api/manager/reports/'+kind+'?from='+from+'&to='+to,{headers:{'X-Session-Scope':'manager'}});if(!response.ok)throw Error('Không xuất được báo cáo');const url=URL.createObjectURL(await response.blob());const a=document.createElement('a');a.href=url;a.download='Pegasus-'+from+'-'+to+'.'+kind;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function action(name,id){
 if(name==='open-page'){page=id;location.hash=id;render();return;}
 if(name==='period')return setPeriod(id);
 if(name==='login')return login(refresh,true);if(name==='refresh')return refresh();if(name==='logout'){await api('/auth/logout','POST');data=null;return refresh();}if(name==='order')return orderView(id);if(name.startsWith('export-'))return exportReport(name.slice(7));if(name==='promo-new'||name==='promo-edit')return promoForm(id);
 if(name==='adjust'){const i=data.inventory.find(i=>i.product_id===Number(id));return formDialog('Điều chỉnh '+i.sku,field('quantity','Tồn thực tế',i.on_hand,'number','min="0" max="100000"')+field('note','Lý do / chứng từ'),async b=>{await api('/manager/inventory','POST',{...b,product_id:Number(id)});await refresh();});}
 const o=await currentOrder(id);
 if(name==='confirm-cancel'){await api('/manager/orders/'+id+'/confirm-cancel','POST',{});}
 else if(name==='cancel')return formDialog('Huỷ đơn '+o.code,field('reason','Lý do huỷ'),async b=>{await api('/manager/orders/'+id+'/cancel','POST',b);await refresh();await orderView(id);},'Xác nhận huỷ đơn');
 else if(name==='assign')return formDialog('Phân công '+o.code,select('staff_id','Người phụ trách',data.staff.filter(s=>s.active&&s.kind!=='warehouse').map(s=>[s.id,s.name]),o.staff_id),async b=>{await api('/manager/orders/'+id,'PATCH',b);await refresh();await orderView(id);});
 else if(name==='next'){
   if(o.status==='pending'&&!o.staff_id)return formDialog('Xác nhận & phân công '+o.code,select('staff_id','Người phụ trách',data.staff.filter(s=>s.active&&s.kind!=='warehouse').map(s=>[s.id,s.name])),async b=>{await api('/manager/orders/'+id,'PATCH',{...b,status:'confirmed'});await refresh();await orderView(id);},'Xác nhận đơn');
   await api('/manager/orders/'+id,'PATCH',{status:next(o)});
 }else if(name==='paid')return formDialog('Xác nhận thu tiền COD','<p>Chỉ ghi nhận sau khi đã nhận đủ tiền theo xác minh thủ công tại cửa hàng.</p>',async()=>{await api('/manager/orders/'+id,'PATCH',{payment_status:'paid'});await refresh();await orderView(id);},'Đã nhận đủ tiền');else return;
 await refresh();await orderView(id);localStorage.setItem('v0_orders_changed',String(Date.now()));toast('Đã cập nhật đơn hàng');
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-page]');if(a){page=a.dataset.page;render();return;}const b=e.target.closest('[data-action]');if(b){b.disabled=true;Promise.resolve(action(b.dataset.action,b.dataset.id)).catch(e=>toast(e.message)).finally(()=>b.disabled=false);}});
window.addEventListener('focus',()=>refresh().catch(e=>toast(e.message)));
window.addEventListener('storage',e=>{if(e.key==='v0_orders_changed')refresh().catch(e=>toast(e.message));});
setInterval(()=>{if(user&&!$('#live-dialog')?.open&&!document.activeElement?.matches('input,select,textarea'))refresh().catch(()=>{});},15000);
refresh().catch(e=>{$('#view').innerHTML='<section class="pan login-panel">'+esc(e.message)+'</section>';});
