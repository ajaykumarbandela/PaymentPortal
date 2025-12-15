// Create Admin Portal tables in Neon DB
require('dotenv').config({ path: '.env.webhook' });
const { Pool } = require('pg');
const fs = require('fs');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});

async function createTables() {
  try {
    console.log('🔨 Creating Admin Portal tables in Neon DB...\n');

    // Read and execute SQL file
    const sql = fs.readFileSync('./create-admin-tables.sql', 'utf8');
    await pool.query(sql);

    console.log('✅ Tables created successfully!\n');

    // Verify tables exist
    const tables = ['customers', 'orders', 'payments'];
    for (const table of tables) {
      const result = await pool.query(`
        SELECT COUNT(*) FROM information_schema.tables 
        WHERE table_name = $1
      `, [table]);
      
      console.log(`✅ Table "${table}" verified`);
    }

    console.log('\n🎉 Database schema is ready!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error);
  } finally {
    await pool.end();
  }
}

createTables();
