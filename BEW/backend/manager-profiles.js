import {pool, rows} from './db.js';

export async function ensureManagerProfiles(db=pool){
 const managers=await rows("SELECT * FROM users WHERE role='manager' AND staff_id IS NULL",[],db);
 for(const u of managers){
  const result=await rows("INSERT INTO staff(store_id,name,email,phone,position,kind,monthly_target,kpi_basis,commission_rate) VALUES(?,?,?,?,'Quản lý cửa hàng','manager',100000000,'personal_revenue',5)",[u.store_id,u.name,u.email,u.phone],db);
  await rows('UPDATE users SET staff_id=? WHERE id=?',[result.insertId,u.id],db);
 }

}
