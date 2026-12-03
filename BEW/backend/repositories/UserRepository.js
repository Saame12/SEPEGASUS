export class UserRepository {
  constructor(database) { this.database = database; }

  async findByEmail(email) {
    return (await this.database.rows('SELECT * FROM users WHERE email=?', [email]))[0];
  }

  async isActiveSalesperson(user, connection, lock = false) {
    const records = await this.database.rows(
      "SELECT id FROM staff WHERE id=? AND store_id=? AND active=1 AND kind='sales'" + (lock ? ' FOR UPDATE' : ''),
      [user.staff_id, user.store_id], connection);
    return records.length > 0;
  }

  async createCustomer({email, passwordHash, name, phone}) {
    const result = await this.database.rows(
      "INSERT INTO users(email,password_hash,name,phone,role) VALUES(?,?,?,?,'customer')",
      [email, passwordHash, name, phone]);
    return {id: result.insertId, role: 'customer'};
  }

  async completedSpend(userId, connection) {
    const [record] = await this.database.rows(
      "SELECT COALESCE(SUM(total-refund_total),0) spend FROM orders WHERE user_id=? AND status='completed'",
      [userId], connection);
    return record.spend;
  }

  updateProfile(userId, profile) {
    return this.database.rows('UPDATE users SET name=?,email=?,phone=?,address=?,dob=?,gender=?,occupation=?,school=? WHERE id=?',
      [profile.name, profile.email, profile.phone, profile.address, profile.dob, profile.gender, profile.occupation, profile.school, userId]);
  }
  async passwordForUpdate(connection, userId) {
    return (await this.database.rows('SELECT password_hash FROM users WHERE id=? FOR UPDATE', [userId], connection))[0].password_hash;
  }
  setPassword(connection, userId, passwordHash) { return this.database.rows('UPDATE users SET password_hash=? WHERE id=?', [passwordHash, userId], connection); }
}
