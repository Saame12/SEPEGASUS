export class SessionRepository {
  constructor(database) { this.database = database; }

  async findUser(token) {
    return (await this.database.rows(
      'SELECT u.id,u.name,u.email,u.phone,u.role,u.store_id,u.staff_id,u.address,u.dob,u.gender,u.occupation,u.school FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires_at>NOW()',
      [token]))[0];
  }

  create(token, userId) {
    return this.database.rows('INSERT INTO sessions(token,user_id,expires_at) VALUES(?,?,NOW()+INTERVAL 7 DAY)', [token, userId]);
  }

  delete(token) { return this.database.rows('DELETE FROM sessions WHERE token=?', [token]); }
  deleteOthers(connection, userId, token) { return this.database.rows('DELETE FROM sessions WHERE user_id=? AND token<>?', [userId, token], connection); }
}
