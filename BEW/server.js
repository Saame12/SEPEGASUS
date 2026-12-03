import {storeService, promotionService, storeReports, stores, accounts, readiness} from './backend/composition.js';
import {StoreController} from './backend/http/StoreController.js';
import {ReportController} from './backend/http/ReportController.js';
import {AccountController} from './backend/http/AccountController.js';
import {orderAudit, orderRead, managerOrders, customerOrders} from './backend/composition.js';
import {OrderController} from './backend/http/OrderController.js';
import {authService, sessionService, catalogService, onlineCheckout} from './backend/composition.js';
import {SessionMiddleware} from './backend/http/SessionMiddleware.js';
import {AuthController, LoginThrottle} from './backend/http/AuthController.js';
import {CatalogController} from './backend/http/CatalogController.js';
import {CheckoutController} from './backend/http/CheckoutController.js';
import {CustomerInput} from './backend/domain/CustomerInput.js';
import {registerSmwApi} from './backend/smw-api.js';
import {pdf} from './backend/report-pdf.js';
import {registerReturns} from './backend/returns.js';
import {releaseExpiredReservations} from './backend/reservations.js';
import express from 'express';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {pool} from './backend/db.js';
import {check,integer} from './backend/domain.js';
import {migrate} from './backend/migrations.js';
import {registerWarehouseRequests} from './backend/warehouse-requests.js';
import {registerAcademicApi,ensureManagerProfiles} from './backend/academic-api.js';
const app=express(),root=path.dirname(fileURLToPath(import.meta.url));
app.disable('x-powered-by');app.use(express.json({limit:'100kb'}));
app.use((req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');if(req.method!=='GET'&&req.headers.origin){try{check(new URL(req.headers.origin).host===req.headers.host,'Origin không hợp lệ',403);}catch(e){return res.status(403).json({error:'Origin không hợp lệ'});}}next();});
const route=(method,url,fn)=>app[method](url,(req,res,next)=>Promise.resolve(fn(req,res)).catch(next));
const cookies = new SessionMiddleware(sessionService);
app.use('/api', (req, res, next) => cookies.handle(req, res, next));
const auth = req => sessionService.requireUser(req.user);
const manager = req => sessionService.requireManager(req.user);
const text = (value, max) => CustomerInput.text(value, max);
const phone = value => CustomerInput.phone(value);
registerSmwApi({app,route,manager,orderList,history});
route('get','/api/health',async(req,res)=>{await readiness();res.json({ok:true,database:'mysql'});});
new AuthController({auth: authService, sessions: sessionService, cookies, throttle: new LoginThrottle()}).registerRoutes(route);
new AccountController({accounts, authorize: auth}).registerRoutes(route);
new CatalogController(catalogService).registerRoutes(route);
function history(db, order, user, status, note) { return orderAudit.history(db, order, user, status, note); }
new CheckoutController({service: onlineCheckout, authorize: auth, prefix: '/api/orders'}).registerRoutes(route);
function orderList(user) { return orderRead.listFor(user); }
new OrderController({read: orderRead, customer: customerOrders, manager: managerOrders, authorize: auth, authorizeManager: manager}).registerRoutes(route);
new StoreController({stores: storeService, promotions: promotionService, authorize: manager}).registerRoutes(route);
new ReportController({reports: storeReports, stores, pdf, authorize: manager}).registerRoutes(route);
registerReturns({route,manager,history,text});
registerWarehouseRequests({route,manager,integer});
registerAcademicApi({route,auth,manager});
app.get(['/smw','/smw/','/smw/index.html'],(req,res)=>res.sendFile(path.resolve(root,'../SMW/index.html')));
for(const file of ['app.js','style.css','StoreApiClient.mjs'])app.get('/smw/'+file,(req,res)=>res.sendFile(path.resolve(root,'../SMW',file)));
app.get('/sma',(req,res)=>res.type('html').send('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pegasus SMA</title><style>body{font-family:system-ui;max-width:680px;margin:40px auto;padding:20px;line-height:1.7}</style><h1>SMA — Ứng dụng nhân viên bán hàng</h1><p>Nhân viên sử dụng ứng dụng trên điện thoại để bán tại quầy, xem đơn được giao, tồn kho và KPI cá nhân.</p><ol><li>Chạy backend bằng <code>npm start</code> tại thư mục SE.</li><li>Ở terminal khác, vào thư mục SMA, chạy <code>npm ci</code> lần đầu, sau đó <code>npm start</code>.</li><li>Mở Expo Go trên điện thoại cùng Wi-Fi và quét mã QR trong terminal.</li></ol><p>Ứng dụng chỉ chấp nhận tài khoản nhân viên bán hàng đã được phân công cửa hàng.</p><a href="/portal">Về cổng vai trò</a></html>'));
app.get('/portal',(req,res)=>res.type('html').send('<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pegasus</title><style>body{font-family:system-ui;margin:40px;line-height:2}a{display:block}</style><h1>Pegasus — Hệ thống chung</h1><a href="/">BEW — Web khách hàng</a><a href="/sma">SMA — App nhân viên bán hàng</a><a href="/smw/">SMW — Web quản lý cửa hàng</a><p>BEW, SMA và SMW sử dụng chung MySQL, tồn kho và đơn hàng.</p></html>'));
app.get([
  '/', '/index.html', '/index3.html', '/tim-kiem', '/san-pham/:id',
  '/gio-hang', '/thanh-toan', '/thanh-toan/:code', '/dat-hang/:code',
  '/tra-cuu', '/don-hang/:code', '/uu-dai', '/dang-nhap', '/dang-ky',
  '/tai-khoan', '/tai-khoan/mat-khau', '/tai-khoan/don-hang'
], (req, res) => res.sendFile(path.join(root, 'index.html')));
app.get('/manager.html',(req,res)=>res.redirect('/smw/'));
for (const file of ['storefront.css','style3.css','storefront-theme.js','client.js','selling-app.js','manager.html','admin.css','manager-app.js','warehouse-requests-ui.js','returns-ui.js','live.css','employee.html','employee-app.js']) {
  app.get('/'+file,(req,res)=>res.sendFile(path.join(root,file)));
}
app.use('/http',express.static(path.join(root,'http')));
app.use('/IMG',express.static(path.join(root,'IMG')));
app.use('/api',(req,res)=>res.status(404).json({error:'API không tồn tại'}));
app.use((e,req,res,next)=>{if(!e.status&&e.code!=='ER_DUP_ENTRY')console.error(e.code||e.message);res.status(e.status|| (e.code==='ER_DUP_ENTRY'?409:500)).json({error:e.status?e.message:e.code==='ER_DUP_ENTRY'?'Dữ liệu đã tồn tại hoặc yêu cầu đã được gửi':'Không thể xử lý. Kiểm tra MySQL và nhật ký máy chủ.'});});
await migrate();await ensureManagerProfiles();
await releaseExpiredReservations();
setInterval(()=>releaseExpiredReservations().catch(error=>console.error('Giải phóng tồn:',error.message)),30000).unref();
const port=Number(process.env.PORT)||4318;
const host=process.env.HOST||'127.0.0.1';
const server=app.listen(port,host,()=>console.log(`Pegasus: http://${host}:${port}`));
server.on('error',async error=>{
  if(error.code==='EADDRINUSE'){
    console.error(`Cổng ${port} đang được sử dụng. Nếu dự án đã chạy, mở http://localhost:${port}. Để chạy lại trong terminal này, dừng phiên cũ bằng Ctrl+C rồi chạy npm start.`);
  }else{
    console.error('Không thể khởi động máy chủ:',error.message);
  }
  await pool.end();
  process.exitCode=1;
});
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>server.close(async()=>{await pool.end();process.exit();}));
