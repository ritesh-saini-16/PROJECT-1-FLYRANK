require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const { createClient } = require('redis');
const fs = require('fs');
const path = require('path');

const InMemoryRepository = require('./src/repositories/inMemoryRepository');
const PostgresRepository = require('./src/repositories/postgresRepository');
const ItemService = require('./src/services/itemService');

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;
const DB_TYPE = process.env.DATABASE_TYPE || 'in_memory';

let repository;
let pgPool = null;
let redisClient = null;
let redisStatus = 'disconnected';

// Initialize Redis client if REDIS_URL is provided (Stretch Goal 1)
async function initRedis() {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  console.log(`Connecting to Redis at ${redisUrl}...`);
  try {
    redisClient = createClient({ 
      url: redisUrl,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 1) {
            return false; // Stop reconnecting after 1 retry
          }
          return 500;
        }
      }
    });
    redisClient.on('error', (err) => {
      // Only log if it's not a connection-closed error during initial failure
      if (redisStatus !== 'disconnected' && redisStatus !== 'failed') {
        console.error('Redis Client Error', err.message);
      }
    });
    await redisClient.connect();
    const pingResult = await redisClient.ping();
    console.log(`Redis Ping Result: ${pingResult}`);
    redisStatus = 'connected';
  } catch (error) {
    console.error('Failed to connect to Redis:', error.message);
    redisStatus = 'disconnected (offline)';
  }
}

// Initialize Database connection
async function initDatabase() {
  if (DB_TYPE === 'postgres') {
    console.log('Using PostgreSQL Repository');
    
    // Connect using database url or credentials
    pgPool = new Pool({
      connectionString: process.env.DATABASE_URL,
      // If DATABASE_URL is not set, use separate fields
      user: process.env.DB_USER,
      host: process.env.DB_HOST,
      database: process.env.DB_NAME,
      password: process.env.DB_PASSWORD,
      port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
    });

    // Test connection
    try {
      const client = await pgPool.connect();
      console.log('Successfully connected to PostgreSQL');
      
      // Run init.sql to ensure table exists
      const initSqlPath = path.join(__dirname, 'db', 'init.sql');
      if (fs.existsSync(initSqlPath)) {
        const initSql = fs.readFileSync(initSqlPath, 'utf8');
        await client.query(initSql);
        console.log('Database schema checked/initialized.');
      }
      client.release();
    } catch (err) {
      console.error('Failed to connect or initialize PostgreSQL:', err.message);
      process.exit(1);
    }

    repository = new PostgresRepository(pgPool);
  } else {
    console.log('Using In-Memory Repository');
    repository = new InMemoryRepository();
  }
}

// Start dependencies and then endpoints
async function startServer() {
  await initRedis();
  await initDatabase();

  const itemService = new ItemService(repository);

  // Endpoint 1: Home / Info
  app.get('/', (req, res) => {
    res.json({
      message: "Hello from the FlyRank Project 1 Stack!",
      track: "Backend AI Engineering",
      database_configured: DB_TYPE,
      redis_status: redisStatus
    });
  });

  // Endpoint 2: System Status
  app.get('/status', (req, res) => {
    res.json({
      status: "healthy",
      uptime: `${Math.round(process.uptime())} seconds`,
      timestamp: new Date().toISOString(),
      database: DB_TYPE,
      redis: redisStatus
    });
  });

  // REST API: Get all items
  app.get('/items', async (req, res) => {
    try {
      const items = await itemService.getAllItems();
      res.json(items);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // REST API: Create item
  app.post('/items', async (req, res) => {
    try {
      const item = await itemService.createItem(req.body);
      res.status(201).json(item);
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // REST API: Get item by ID
  app.get('/items/:id', async (req, res) => {
    try {
      const item = await itemService.getItemById(req.params.id);
      if (!item) {
        return res.status(404).json({ error: 'Item not found' });
      }
      res.json(item);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // REST API: Delete item
  app.delete('/items/:id', async (req, res) => {
    try {
      const success = await itemService.deleteItem(req.params.id);
      if (!success) {
        return res.status(404).json({ error: 'Item not found' });
      }
      res.json({ message: 'Item deleted successfully' });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  // REST API: Search items (Stretch Goal 2)
  app.get('/items/search/:name', async (req, res) => {
    try {
      const results = await itemService.searchItems(req.params.name);
      res.json(results);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.listen(PORT, () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

startServer();
