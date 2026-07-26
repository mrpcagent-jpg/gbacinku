const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
require('dotenv').config();

const { pool, initializeDatabase } = require('./db');

const PORT = process.env.PORT || 4000;
const app = express();

app.use(cors());
app.use(bodyParser.json({ limit: '5mb' }));

function normalizeRole(role, email) {
  const normalized = (role || '').toString().trim().toLowerCase();
  if (['admin', 'agent', 'farmer'].includes(normalized)) {
    return normalized;
  }

  if (email && email.toLowerCase().includes('admin')) {
    return 'admin';
  }

  return 'farmer';
}

function toFarmerResponse(row) {
  const payload = row.payload || {};
  return {
    id: row.id,
    ...payload,
    phone: row.phone || payload?.biodata?.phone || payload?.phone || null,
    agentId: row.agent_id || payload?.agentId || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', database: 'postgresql' });
});

// Register endpoint
app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, displayName, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const normalizedRole = normalizeRole(role, email);

    // Check if user already exists
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length) {
      return res.status(409).json({ error: 'Email already registered' });
    }

    // Hash password
    const passwordHash = await bcrypt.hash(password, 10);
    const userId = `user_${Date.now()}`;

    // Create user
    await pool.query(
      `INSERT INTO users (id, email, password_hash, display_name, role)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId, email, passwordHash, displayName || email.split('@')[0], normalizedRole]
    );

    res.json({
      id: userId,
      email,
      displayName: displayName || email.split('@')[0],
      role: normalizedRole,
      created: true,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register' });
  }
});

// Login endpoint
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Find user by email
    const { rows } = await pool.query(
      'SELECT id, email, password_hash, display_name, role, is_active FROM users WHERE email = $1',
      [email]
    );

    if (!rows.length) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = rows[0];

    // Check if user is active
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is inactive' });
    }

    // Verify password
    const passwordValid = await bcrypt.compare(password, user.password_hash);
    if (!passwordValid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    // Update last_login
    await pool.query(
      'UPDATE users SET last_login = NOW() WHERE id = $1',
      [user.id]
    );

    res.json({
      id: user.id,
      email: user.email,
      displayName: user.display_name,
      role: user.role,
      loggedIn: true,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Failed to login' });
  }
});

app.get('/api/farmers', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, phone, agent_id, payload, created_at, updated_at FROM farmers ORDER BY created_at DESC'
    );
    res.json(rows.map(toFarmerResponse));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read farmers' });
  }
});

app.get('/api/admin/users', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, email, display_name, role, is_active, created_at, last_login FROM users ORDER BY created_at DESC'
    );

    res.json(rows.map((row) => ({
      id: row.id,
      email: row.email,
      displayName: row.display_name,
      role: row.role,
      isActive: row.is_active,
      createdAt: row.created_at,
      lastLogin: row.last_login,
    })));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read users' });
  }
});

app.get('/api/farmers/:id', async (req, res) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, phone, agent_id, payload, created_at, updated_at FROM farmers WHERE id = $1',
      [req.params.id]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'Farmer not found' });
    }

    res.json(toFarmerResponse(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read farmer' });
  }
});

app.post('/api/farmers', async (req, res) => {
  try {
    const farmer = req.body || {};
    const payload = farmer;
    const phone = farmer?.biodata?.phone || farmer?.phone || null;
    const id = farmer?.id || `srv_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
    const agentId = farmer?.agentId || null;

    // If the incoming payload already has an ID and the farmer exists, update instead of inserting.
    if (farmer?.id) {
      const existingById = await pool.query('SELECT id FROM farmers WHERE id = $1', [farmer.id]);
      if (existingById.rows.length) {
        await pool.query(
          `UPDATE farmers
           SET phone = $1, agent_id = $2, payload = $3, updated_at = NOW()
           WHERE id = $4`,
          [phone, agentId, payload, farmer.id]
        );
        return res.json({ id: farmer.id, updated: true });
      }
    }

    if (phone) {
      const existingByPhone = await pool.query('SELECT id FROM farmers WHERE phone = $1', [phone]);
      if (existingByPhone.rows.length) {
        await pool.query(
          `UPDATE farmers
           SET payload = $1, agent_id = $2, updated_at = NOW()
           WHERE id = $3`,
          [payload, agentId, existingByPhone.rows[0].id]
        );
        return res.json({ id: existingByPhone.rows[0].id, updated: true });
      }
    }

    await pool.query(
      `INSERT INTO farmers (id, phone, agent_id, payload, created_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())`,
      [id, phone, agentId, payload]
    );

    res.json({ id, created: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save farmer' });
  }
});

app.put('/api/farmers/:id', async (req, res) => {
  try {
    const farmer = req.body || {};
    const phone = farmer?.biodata?.phone || farmer?.phone || null;
    const agentId = farmer?.agentId || null;

    const { rowCount } = await pool.query(
      `UPDATE farmers
       SET phone = $1, agent_id = $2, payload = $3, updated_at = NOW()
       WHERE id = $4`,
      [phone, agentId, farmer, req.params.id]
    );

    if (!rowCount) {
      return res.status(404).json({ error: 'Farmer not found' });
    }

    res.json({ id: req.params.id, updated: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update farmer' });
  }
});

app.delete('/api/farmers/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM farmers WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Farmer not found' });
    res.json({ id: req.params.id, deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete farmer' });
  }
});

function toVisitResponse(row) {
  const payload = row.payload || {};
  return {
    id: row.id,
    farmerId: row.farmer_id || payload?.farmerId || null,
    farmerName: row.farmer_name || payload?.farmerName || null,
    farmerPhone: row.farmer_phone || payload?.farmerPhone || null,
    type: row.type || payload?.type || 'inspection',
    priority: row.priority || payload?.priority || 'medium',
    status: row.status || payload?.status || 'scheduled',
    notes: row.notes || payload?.notes || null,
    duration: row.duration || payload?.duration || 60,
    reminder: typeof row.reminder === 'boolean' ? row.reminder : payload?.reminder ?? true,
    reminderTime: row.reminder_time || payload?.reminderTime || 60,
    date: payload?.date || row.scheduled_at || null,
    time: payload?.time || row.scheduled_at || null,
    scheduledAt: row.scheduled_at || payload?.scheduledAt || null,
    location: payload?.location || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    payload,
  };
}

app.get('/api/visits', async (req, res) => {
  try {
    const { farmerId, status, startDate, endDate } = req.query;
    const conditions = [];
    const values = [];

    if (farmerId) {
      values.push(farmerId);
      conditions.push(`farmer_id = $${values.length}`);
    }
    if (status) {
      values.push(status);
      conditions.push(`status = $${values.length}`);
    }
    if (startDate) {
      values.push(startDate);
      conditions.push(`scheduled_at >= $${values.length}`);
    }
    if (endDate) {
      values.push(endDate);
      conditions.push(`scheduled_at <= $${values.length}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const query = `SELECT * FROM visits ${whereClause} ORDER BY scheduled_at DESC`;

    const { rows } = await pool.query(query, values);
    res.json(rows.map(toVisitResponse));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read visits' });
  }
});

app.get('/api/visits/:id', async (req, res) => {
  try {
    const { rows } = await pool.query('SELECT * FROM visits WHERE id = $1', [req.params.id]);
    if (!rows.length) {
      return res.status(404).json({ error: 'Visit not found' });
    }
    res.json(toVisitResponse(rows[0]));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read visit' });
  }
});

function resolveScheduledAt(body) {
  if (body?.scheduledAt) {
    return new Date(body.scheduledAt).toISOString();
  }

  if (body?.date && body?.time) {
    const datePart = new Date(body.date).toISOString().split('T')[0];
    const timePart = new Date(body.time).toISOString().split('T')[1];
    return new Date(`${datePart}T${timePart}`).toISOString();
  }

  if (body?.date) {
    return new Date(body.date).toISOString();
  }

  return new Date().toISOString();
}

app.post('/api/visits', async (req, res) => {
  try {
    const visit = req.body || {};
    const id = visit?.id || `visit_${Date.now()}`;
    const scheduledAt = resolveScheduledAt(visit);

    await pool.query(
      `INSERT INTO visits (
         id, farmer_id, farmer_name, farmer_phone, type, priority, status,
         notes, duration, reminder, reminder_time, scheduled_at, payload, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW(),NOW())`,
      [
        id,
        visit.farmerId || null,
        visit.farmerName || null,
        visit.farmerPhone || null,
        visit.type || 'inspection',
        visit.priority || 'medium',
        visit.status || 'scheduled',
        visit.notes || null,
        visit.duration || 60,
        visit.reminder ?? true,
        visit.reminderTime || 60,
        scheduledAt,
        visit,
      ]
    );

    res.json({ id, created: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save visit' });
  }
});

app.put('/api/visits/:id', async (req, res) => {
  try {
    const visit = req.body || {};
    const scheduledAt = resolveScheduledAt(visit);

    const { rowCount } = await pool.query(
      `UPDATE visits SET
         farmer_id = $1,
         farmer_name = $2,
         farmer_phone = $3,
         type = $4,
         priority = $5,
         status = $6,
         notes = $7,
         duration = $8,
         reminder = $9,
         reminder_time = $10,
         scheduled_at = $11,
         payload = $12,
         updated_at = NOW()
       WHERE id = $13`,
      [
        visit.farmerId || null,
        visit.farmerName || null,
        visit.farmerPhone || null,
        visit.type || 'inspection',
        visit.priority || 'medium',
        visit.status || 'scheduled',
        visit.notes || null,
        visit.duration || 60,
        visit.reminder ?? true,
        visit.reminderTime || 60,
        scheduledAt,
        visit,
        req.params.id,
      ]
    );

    if (!rowCount) {
      return res.status(404).json({ error: 'Visit not found' });
    }

    res.json({ id: req.params.id, updated: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update visit' });
  }
});

app.delete('/api/visits/:id', async (req, res) => {
  try {
    const { rowCount } = await pool.query('DELETE FROM visits WHERE id = $1', [req.params.id]);
    if (!rowCount) return res.status(404).json({ error: 'Visit not found' });
    res.json({ id: req.params.id, deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete visit' });
  }
});

app.get('/api/visits/stats', async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const params = [];
    const clauses = [];

    if (startDate) {
      params.push(startDate);
      clauses.push(`scheduled_at >= $${params.length}`);
    }
    if (endDate) {
      params.push(endDate);
      clauses.push(`scheduled_at <= $${params.length}`);
    }

    const whereClause = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const query = `SELECT status, COUNT(*) AS count FROM visits ${whereClause} GROUP BY status`;
    const { rows } = await pool.query(query, params);

    const stats = rows.reduce((acc, row) => {
      acc[row.status] = Number(row.count);
      return acc;
    }, {});

    res.json({ stats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to read visit stats' });
  }
});

initializeDatabase()
  .then(() => console.log('Database initialization complete'))
  .catch((err) => console.error('Database initialization failed:', err.message));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`GBACINKU backend running on http://0.0.0.0:${PORT}`);
  console.log(`Access from local machine: http://localhost:${PORT}`);
  console.log(`Access from Android emulator: http://10.0.2.2:${PORT}`);
});
