import {pool,rows,tx} from '../backend/db.js';
import {check,hash,verify} from '../backend/domain.js';

// Explicit demo setup only; never run as part of server startup or migration.
const email='staff.q1@v0tech.vn';
try {
 const result=await tx(async db=>{
  const [store]=await rows('SELECT id,name FROM stores WHERE id=1 FOR UPDATE',[],db);
  check(store,'Chưa có cửa hàng ID 1 để tạo nhân viên mẫu');
  const [existing]=await rows('SELECT * FROM users WHERE email=? FOR UPDATE',[email],db);
  if(existing){
   check(existing.role==='employee'&&existing.store_id===store.id,'Email đã thuộc tài khoản khác; cần kiểm tra thủ công');
   check(verify('Demo@12345',existing.password_hash),'Tài khoản đã có mật khẩu khác; giữ nguyên tài khoản hiện có');
   const [staff]=await rows("SELECT id FROM staff WHERE id=? AND store_id=? AND active=1 AND kind='sales'",[existing.staff_id,store.id],db);
   check(staff,'Tài khoản hiện có chưa có phân công bán hàng hợp lệ');
   return {created:false,email,store:store.name};
  }
  // Use an unlinked sales employee, otherwise add a clearly named demo employee.
  let [staff]=await rows("SELECT s.id,s.name,s.phone FROM staff s WHERE s.store_id=? AND s.kind='sales' AND s.active=1 AND NOT EXISTS(SELECT 1 FROM users u WHERE u.staff_id=s.id) ORDER BY s.id LIMIT 1 FOR UPDATE",[store.id],db);
  if(!staff){
   staff={name:'Nhân viên mẫu SMA Quận 1',phone:'0900000000'};
   const added=await rows("INSERT INTO staff(store_id,name,email,phone,position,kind,monthly_target,kpi_basis,commission_rate) VALUES(?,?,?,?,'Nhân viên bán hàng','sales',150000000,'personal_revenue',5)",[store.id,staff.name,email,staff.phone],db);
   staff.id=added.insertId;
  }
  await rows("INSERT INTO users(email,password_hash,name,phone,role,store_id,staff_id) VALUES(?,?,?,?,'employee',?,?)",[email,hash('Demo@12345'),staff.name,staff.phone,store.id,staff.id],db);
  return {created:true,email,store:store.name};
 });
 console.log(JSON.stringify(result));
}catch(error){console.error(error.status?error.message:error.code||error.message);process.exitCode=1;}
finally{await pool.end();}
