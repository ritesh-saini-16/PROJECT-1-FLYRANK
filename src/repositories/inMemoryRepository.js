class InMemoryRepository {
  constructor() {
    this.items = [];
    this.currentId = 1;
  }

  async getAll() {
    return [...this.items];
  }

  async create(itemData) {
    const newItem = {
      id: this.currentId++,
      name: itemData.name,
      description: itemData.description,
      created_at: new Date().toISOString()
    };
    this.items.push(newItem);
    return newItem;
  }

  async getById(id) {
    const item = this.items.find(i => i.id === parseInt(id, 10));
    return item || null;
  }

  async deleteById(id) {
    const parsedId = parseInt(id, 10);
    const index = this.items.findIndex(i => i.id === parsedId);
    if (index === -1) return false;
    this.items.splice(index, 1);
    return true;
  }

  async searchByName(nameQuery) {
    const normalizedQuery = nameQuery.toLowerCase();
    return this.items.filter(i => i.name.toLowerCase().includes(normalizedQuery));
  }
}

module.exports = InMemoryRepository;
