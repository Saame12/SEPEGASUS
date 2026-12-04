import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import mysql from 'mysql2/promise';
import {config} from '../backend/db.js';
import {verify} from '../backend/domain.js';

test('seed dùng database được cấu hình, nguyên tử và không ghi đè dữ liệu có sẵn',{timeout:60000},async t=>{
 const admin=await mysql.createConnection({...config,database:undefined});
 const created=[];
 function command(script,database){return spawnSync(process.execPath,[script],{env:{...process.env,DB_NAME:database},encoding:'utf8',windowsHide:true});}
 async function fresh(suffix){
  const database='pegasus_seed_test_'+process.pid+'_'+suffix;created.push(database);
  const setup=command('scripts/setup-db.js',database);assert.equal(setup.status,0,setup.stderr);
  return {database,db:await mysql.createConnection({...config,database})};
 }
 try{
  await t.test('database trống có đầy đủ dữ liệu và tài khoản; chạy lại giữ nguyên',async()=>{
   const {database,db}=await fresh('full');
   try{
    const seeded=command('scripts/seed-demo.mjs',database);assert.equal(seeded.status,0,seeded.stderr);assert.match(seeded.stdout,new RegExp(database));
    for(const [table,count] of [['stores',2],['products',8],['users',7],['orders',19]]){const [[r]]=await db.query('SELECT COUNT(*) n FROM '+table);assert.equal(r.n,count,table);}
    const [[staff]]=await db.execute("SELECT u.password_hash,u.role,s.kind,s.active,u.store_id=s.store_id valid_store FROM users u JOIN staff s ON s.id=u.staff_id WHERE u.email=?",['staff.q1@v0tech.vn']);
    assert.ok(verify('Demo@12345',staff.password_hash));assert.equal(staff.role,'employee');assert.equal(staff.kind,'sales');assert.equal(staff.active,1);assert.equal(staff.valid_store,1);
    const [[snapshot]]=await db.query('SELECT COUNT(*) n FROM order_items WHERE unit_cost IS NULL');assert.equal(snapshot.n,0);
    const [[stock]]=await db.query('SELECT COUNT(*) n FROM inventory WHERE quantity<reserved+blocked');assert.equal(stock.n,0);
    const [[before]]=await db.query('SELECT SUM(total) total,COUNT(*) n FROM orders');
    const again=command('scripts/seed-demo.mjs',database);assert.equal(again.status,0,again.stderr);assert.match(again.stdout,/Bỏ qua seed/);
    const [[after]]=await db.query('SELECT SUM(total) total,COUNT(*) n FROM orders');assert.deepEqual(after,before);
    const [[person]]=await db.execute('SELECT password_hash FROM users WHERE email=?',['staff.q1@v0tech.vn']);assert.equal(person.password_hash,staff.password_hash);
   }finally{await db.end();}
  });
  await t.test('dữ liệu danh mục có sẵn cũng ngăn seed dù chưa có tài khoản',async()=>{
   const {database,db}=await fresh('partial');
   try{
    await db.query("INSERT INTO brands(name) VALUES('Giữ nguyên')");
    const result=command('scripts/seed-demo.mjs',database);assert.equal(result.status,0,result.stderr);assert.match(result.stdout,/Bỏ qua seed/);
    const [[stores]]=await db.query('SELECT COUNT(*) n FROM stores');assert.equal(stores.n,0);
    const [[brands]]=await db.query('SELECT COUNT(*) n FROM brands');assert.equal(brands.n,1);
   }finally{await db.end();}
  });
  await t.test('lỗi giữa chừng rollback toàn bộ và giải phóng khoá seed',async()=>{
   const {database,db}=await fresh('rollback');
   try{
    await db.query("CREATE TRIGGER seed_fail BEFORE INSERT ON products FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='seed failure test'");
    const result=command('scripts/seed-demo.mjs',database);assert.equal(result.status,1);
    for(const table of ['stores','users','staff','categories','brands']){const [[r]]=await db.query('SELECT COUNT(*) n FROM '+table);assert.equal(r.n,0,table);}
    await db.query('DROP TRIGGER seed_fail');const retry=command('scripts/seed-demo.mjs',database);assert.equal(retry.status,0,retry.stderr);
   }finally{await db.end();}
  });
 }finally{
  for(const database of created){assert.match(database,/^pegasus_seed_test_[0-9]+_(full|partial|rollback)$/);await admin.query('DROP DATABASE IF EXISTS '+admin.escapeId(database));}
  await admin.end();
 }
});
