class ItemService {
  constructor(repository) {
    this.repository = repository;
  }

  async getAllItems() {
    return this.repository.getAll();
  }

  async createItem(itemData) {
    if (!itemData.name) {
      throw new Error('Item name is required');
    }
    return this.repository.create(itemData);
  }

  async getItemById(id) {
    return this.repository.getById(id);
  }

  async deleteItem(id) {
    return this.repository.deleteById(id);
  }

  async searchItems(query) {
    if (!query) return [];
    return this.repository.searchByName(query);
  }
}

module.exports = ItemService;
