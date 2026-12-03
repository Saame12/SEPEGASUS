export class StaffRepository {
  constructor(database) { this.database = database; }
  async find(store, id, {active = false} = {}) {
    return (await this.database.rows('SELECT * FROM staff WHERE id=? AND store_id=?' + (active ? ' AND active=1' : ''), [id, store]))[0];
  }
  async hasAccount(id) { return (await this.database.rows('SELECT id FROM users WHERE staff_id=?', [id])).length > 0; }
  createAccount(user, staff, email, passwordHash) {
    return this.database.rows("INSERT INTO users(email,password_hash,name,phone,role,store_id,staff_id) VALUES(?,?,?,?,'employee',?,?)",
      [email, passwordHash, staff.name, staff.phone, user.store_id, staff.id]);
  }
  setTarget(id, period, target) {
    return this.database.rows('INSERT INTO bm_targets(staff_id,period,amount) VALUES(?,?,?) ON DUPLICATE KEY UPDATE amount=VALUES(amount)', [id, period, target]);
  }
}
