/** MySQL adapter and unit of work. Repositories receive this port through their constructor. */
export class MySqlDatabase {
  constructor(pool) { this.pool = pool; }

  async rows(sql, args = [], connection = this.pool) {
    if (connection !== this.pool) {
      const [result] = await connection.execute(sql, args);
      return result;
    }
    const client = await this.pool.getConnection();
    try {
      await client.query("SET time_zone='+07:00'");
      const [result] = await client.execute(sql, args);
      return result;
    } finally { client.release(); }
  }

  async transaction(work) {
    const client = await this.pool.getConnection();
    try {
      await client.query("SET time_zone='+07:00'");
      await client.beginTransaction();
      const result = await work(client);
      await client.commit();
      return result;
    } catch (error) {
      await client.rollback();
      throw error;
    } finally { client.release(); }
  }
}
