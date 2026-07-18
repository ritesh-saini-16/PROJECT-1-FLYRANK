class PostgresRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async getAll() {
    const result = await this.pool.query('SELECT * FROM items ORDER BY id ASC');
    return result.rows;
  }

  async create(itemData) {
    const result = await this.pool.query(
      'INSERT INTO items (name, description) VALUES ($1, $2) RETURNING *',
      [itemData.name, itemData.description]
    );
    return result.rows[0];
  }

  async getById(id) {
    const result = await this.pool.query('SELECT * FROM items WHERE id = $1', [id]);
    return result.rows[0] || null;
  }

  async deleteById(id) {
    const result = await this.pool.query('DELETE FROM items WHERE id = $1', [id]);
    return result.rowCount > 0;
  }

  async searchByName(nameQuery) {
    // For performance testing we search exact name or pattern matching
    const result = await this.pool.query(
      'SELECT * FROM items WHERE name = $1',
      [nameQuery]
    );
    return result.rows;
  }
}

module.exports = PostgresRepository;
