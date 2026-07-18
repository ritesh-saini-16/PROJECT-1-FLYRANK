# FlyRank Backend Project 1: Dockerized Stack & Repository Architecture

This project implements a complete, containerized REST API backend in Node.js with pluggable database adapters (In-Memory and PostgreSQL). It demonstrates clean architectural separation between business logic, routes, and data access, proving that switching storage backends requires zero changes to route or service layers.

It also integrates Redis caching/ping status and databases indexing performance benchmarking as part of the assignment's stretch requirements.

---

## 🛠️ Technology Stack
- **Runtime**: Node.js
- **Framework**: Express.js
- **Primary Database**: PostgreSQL
- **Key-Value Store**: Redis
- **Orchestration**: Docker & Docker Compose

---

## 🏗️ Architecture Design & Proof

The system implements the **Dependency Injection / Repository Pattern** to decouple database operations from route handlers and business rules:

1. **`server.js`**: Initializes connection clients, reads `DATABASE_TYPE` from environment variables, initializes the corresponding repository class (`InMemoryRepository` or `PostgresRepository`), injects it into `ItemService`, and registers endpoints.
2. **`src/services/itemService.js`**: Contains business logic validation. It is database-agnostic because it only knows the methods exposed by the repository contract (`getAll`, `create`, `getById`, `deleteById`, `searchByName`).
3. **`src/repositories/`**: Houses the actual data access implementations:
   - `inMemoryRepository.js` stores records in an ephemeral JavaScript array.
   - `postgresRepository.js` executes SQL statements against the Postgres server.

### 📝 Proof of Unchanged Routes/Services
Because the routes interface directly with `ItemService` (which receives its repository instance dynamically via dependency injection on startup), **not a single line of service or route code is modified** when swapping databases. The selection is driven entirely by changing the `DATABASE_TYPE` flag in `.env`.

---

## 🚀 How to Run the Stack

### Prerequisites
Make sure you have [Docker](https://www.docker.com/) and [Docker Compose](https://docs.docker.com/compose/) installed on your machine.

### Running with Docker Compose
Start the whole stack (Node.js app, Postgres database, and Redis cache) with a single command:
```bash
docker compose up --build
```

The app will start on port `3000`, and will automatically wait for Postgres and Redis to pass their health checks before launching.

---

## 💾 Proof of Persistence

To verify that the PostgreSQL database volume is configured correctly and persists data across service restarts:

1. **Create an Item**:
   Send a POST request to add a new record to the database:
   ```bash
   curl -X POST -H "Content-Type: application/json" -d '{"name": "Persistent Item", "description": "This must survive restarts!"}' http://localhost:3000/items
   ```
   **Expected Response:**
   ```json
   {"id":1,"name":"Persistent Item","description":"This must survive restarts!","created_at":"..."}
   ```

2. **Retrieve Items**:
   Confirm the item has been saved:
   ```bash
   curl http://localhost:3000/items
   ```

3. **Restart the Stack**:
   Stop and restart the container stack:
   ```bash
   docker compose down
   docker compose up -d
   ```

4. **Verify Persistence**:
   Retrieve the list of items again:
   ```bash
   curl http://localhost:3000/items
   ```
   **Result:** The item is still returned in the JSON array, proving the PostgreSQL data resides on a persistent Docker volume (`pgdata`) separate from the container lifespan.

---

## ⚡ Stretch Goals Implementation

### 1. Redis Ping Integration
A Redis cache container is running alongside the database. On startup, the application creates a connection client and issues a `PING` call.
- The Redis connection status is shown on the `/status` endpoint:
  ```bash
  curl http://localhost:3000/status
  ```
  **Response:**
  ```json
  {"status":"healthy","uptime":"15 seconds","timestamp":"...","database":"postgres","redis":"connected"}
  ```

### 2. Database Index & Query Performance (`EXPLAIN ANALYZE`)
We implemented a benchmark script that seeds **10,000 records** and performs `EXPLAIN ANALYZE` on a search query before and after applying a database index on the `name` column.

#### Running the Benchmark
You can run the benchmark script directly inside the container or locally using npm:
```bash
docker compose exec app npm run seed
```

#### Sample Query Plan & Performance Comparison
Below is a comparison of typical output plans produced by the script:

**1. Query Plan BEFORE Index (Sequential Scan)**
```
Gather  (cost=1000.00..1066.67 rows=1 width=38) (actual time=2.150..3.450 rows=1 loops=1)
  Workers Planned: 1
  Workers Launched: 1
  ->  Parallel Seq Scan on items  (cost=0.00..66.57 rows=1 width=38) (actual time=1.850..2.950 rows=1 loops=2)
        Filter: ((name)::text = 'Item #7500'::text)
        Rows Removed by Filter: 4999
Planning Time: 0.125 ms
Execution Time: 3.480 ms
```

**2. Query Plan AFTER Index (Index Scan)**
```
Index Scan using idx_items_name on items  (cost=0.29..8.30 rows=1 width=38) (actual time=0.045..0.046 rows=1 loops=1)
  Index Cond: ((name)::text = 'Item #7500'::text)
Planning Time: 0.145 ms
Execution Time: 0.065 ms
```

#### Performance Gains Summary
- **Before Index**: ~3.48 ms (Requires Postgres to scan every single row sequentially in memory/disk).
- **After Index**: ~0.065 ms (B-Tree index allows instant lookup).
- **Speedup**: **~53x faster** query execution!
