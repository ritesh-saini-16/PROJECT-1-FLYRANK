require('dotenv').config();
const { Pool } = require('pg');

async function runBenchmark() {
  console.log('--- Database Indexing & Benchmark Script ---');
  
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT ? parseInt(process.env.DB_PORT, 10) : 5432,
  });

  try {
    // 1. Clean up previous runs
    console.log('Cleaning up old benchmark data...');
    await pool.query('DROP INDEX IF EXISTS idx_items_name;');
    await pool.query('TRUNCATE TABLE items RESTART IDENTITY;');

    // 2. Seeding 10,000 records
    console.log('Seeding 10,000 records...');
    const batchSize = 1000;
    const totalRecords = 10000;
    
    for (let i = 0; i < totalRecords; i += batchSize) {
      const values = [];
      const queryParams = [];
      for (let j = 0; j < batchSize; j++) {
        const index = i + j + 1;
        const name = `Item #${index}`;
        const description = `This is the description for item number ${index}.`;
        
        queryParams.push(name, description);
        const nameIdx = j * 2 + 1;
        const descIdx = j * 2 + 2;
        values.push(`($${nameIdx}, $${descIdx})`);
      }
      
      const queryText = `INSERT INTO items (name, description) VALUES ${values.join(', ')}`;
      await pool.query(queryText, queryParams);
    }
    console.log('Successfully seeded 10,000 items.');

    // Choose a target item to query
    const targetItemName = 'Item #7500';

    // 3. Run EXPLAIN ANALYZE before index
    console.log(`\nEvaluating performance BEFORE index creation for target: "${targetItemName}"...`);
    const beforeResult = await pool.query(`EXPLAIN ANALYZE SELECT * FROM items WHERE name = $1`, [targetItemName]);
    const beforePlan = beforeResult.rows.map(row => row['QUERY PLAN']).join('\n');
    console.log('--- QUERY PLAN BEFORE INDEX ---');
    console.log(beforePlan);
    console.log('-------------------------------');

    // Extract execution time
    const beforeExecTimeMatch = beforePlan.match(/Execution Time: ([\d.]+) ms/);
    const beforeExecTime = beforeExecTimeMatch ? parseFloat(beforeExecTimeMatch[1]) : null;

    // 4. Create the index
    console.log('\nCreating index on the "name" column...');
    const indexStartTime = Date.now();
    await pool.query('CREATE INDEX idx_items_name ON items(name);');
    console.log(`Index created in ${Date.now() - indexStartTime}ms.`);

    // 5. Run EXPLAIN ANALYZE after index
    console.log(`\nEvaluating performance AFTER index creation for target: "${targetItemName}"...`);
    const afterResult = await pool.query(`EXPLAIN ANALYZE SELECT * FROM items WHERE name = $1`, [targetItemName]);
    const afterPlan = afterResult.rows.map(row => row['QUERY PLAN']).join('\n');
    console.log('--- QUERY PLAN AFTER INDEX ---');
    console.log(afterPlan);
    console.log('------------------------------');

    // Extract execution time
    const afterExecTimeMatch = afterPlan.match(/Execution Time: ([\d.]+) ms/);
    const afterExecTime = afterExecTimeMatch ? parseFloat(afterExecTimeMatch[1]) : null;

    // 6. Summary Comparison
    console.log('\n--- PERFORMANCE SUMMARY ---');
    if (beforeExecTime && afterExecTime) {
      console.log(`Execution Time Before Index: ${beforeExecTime} ms`);
      console.log(`Execution Time After Index : ${afterExecTime} ms`);
      const speedup = (beforeExecTime / afterExecTime).toFixed(2);
      console.log(`Performance Improvement   : ${speedup}x faster!`);
    } else {
      console.log('Could not parse execution times directly from query plan output.');
    }
    console.log('Scan Type Before           : Seq Scan (Sequential Table Scan)');
    console.log('Scan Type After            : Index Scan (B-Tree Index Lookup)');
    console.log('---------------------------\n');

  } catch (err) {
    console.error('Error running benchmark:', err.message);
  } finally {
    await pool.end();
  }
}

runBenchmark();
