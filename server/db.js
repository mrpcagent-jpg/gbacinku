const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : false,
});

async function initializeDatabase() {
  const client = await pool.connect();

  try {
    // Users table
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role VARCHAR(50) NOT NULL DEFAULT 'farmer',
        display_name TEXT,
        phone_number TEXT,
        is_active BOOLEAN DEFAULT TRUE,
        last_login TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
      CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
    `);

    // User agents table (for agent-specific details)
    await client.query(`
      CREATE TABLE IF NOT EXISTS user_agents (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
        agency_name TEXT,
        license_number TEXT,
        phone_number TEXT,
        address TEXT,
        zone TEXT,
        region TEXT,
        payload JSONB DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_user_agents_user_id ON user_agents(user_id);
      CREATE INDEX IF NOT EXISTS idx_user_agents_zone ON user_agents(zone);
      CREATE INDEX IF NOT EXISTS idx_user_agents_region ON user_agents(region);
    `);

    // Farmers table
    await client.query(`
      CREATE TABLE IF NOT EXISTS farmers (
        id TEXT PRIMARY KEY,
        phone TEXT UNIQUE,
        agent_id TEXT REFERENCES users(id) ON DELETE SET NULL,
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_farmers_phone ON farmers(phone);
      CREATE INDEX IF NOT EXISTS idx_farmers_agent_id ON farmers(agent_id);
    `);

    // Visits table for scheduled farmer visits
    await client.query(`
      CREATE TABLE IF NOT EXISTS visits (
        id TEXT PRIMARY KEY,
        farmer_id TEXT REFERENCES farmers(id) ON DELETE CASCADE,
        farmer_name TEXT,
        farmer_phone TEXT,
        type TEXT NOT NULL DEFAULT 'inspection',
        priority TEXT NOT NULL DEFAULT 'medium',
        status TEXT NOT NULL DEFAULT 'scheduled',
        notes TEXT,
        duration INTEGER DEFAULT 60,
        reminder BOOLEAN DEFAULT TRUE,
        reminder_time INTEGER DEFAULT 60,
        scheduled_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        payload JSONB NOT NULL DEFAULT '{}'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_visits_farmer_id ON visits(farmer_id);
      CREATE INDEX IF NOT EXISTS idx_visits_status ON visits(status);
      CREATE INDEX IF NOT EXISTS idx_visits_scheduled_at ON visits(scheduled_at);
    `);

    console.log('Database initialization complete');
  } finally {
    client.release();
  }
}

module.exports = {
  pool,
  initializeDatabase,
};
