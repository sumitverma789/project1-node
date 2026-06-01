require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const Redis = require('ioredis');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// --- PostgreSQL ---
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME || 'cruddb',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
});

// --- Redis ---
const redis = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: Number(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  lazyConnect: true,
});

redis.on('error', (err) => console.error('Redis error:', err.message));

const CACHE_TTL = 60; // seconds

async function initDB() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL UNIQUE,
      age INTEGER
    )
  `);
  console.log('PostgreSQL: users table ready.');
}

async function invalidateCache(id) {
  await redis.del('users:all');
  if (id !== undefined) await redis.del(`users:${id}`);
}

// Health check
app.get('/', async (req, res) => {
  let dbStatus = 'ok';
  let redisStatus = 'ok';

  try {
    await pool.query('SELECT 1');
  } catch {
    dbStatus = 'error';
  }

  try {
    await redis.ping();
  } catch {
    redisStatus = 'error';
  }

  res.json({ message: 'Basic CRUD backend is running.', postgres: dbStatus, redis: redisStatus });
});

// Create user
app.post('/users', async (req, res) => {
  const { name, email, age } = req.body;
  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required.' });
  }

  try {
    const result = await pool.query(
      'INSERT INTO users (name, email, age) VALUES ($1, $2, $3) RETURNING *',
      [name, email, age || null]
    );
    await invalidateCache();
    res.status(201).json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already exists.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Database error.' });
  }
});

// Read all users (cached)
app.get('/users', async (req, res) => {
  try {
    const cached = await redis.get('users:all');
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const result = await pool.query('SELECT * FROM users ORDER BY id');
    await redis.setex('users:all', CACHE_TTL, JSON.stringify(result.rows));
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// Read user by ID (cached)
app.get('/users/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const cached = await redis.get(`users:${id}`);
    if (cached) {
      return res.json(JSON.parse(cached));
    }

    const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await redis.setex(`users:${id}`, CACHE_TTL, JSON.stringify(result.rows[0]));
    res.json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// Update user
app.put('/users/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, email, age } = req.body;

  if (!name && !email && age === undefined) {
    return res.status(400).json({ error: 'At least one field (name, email, age) is required.' });
  }

  try {
    const current = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (current.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const user = current.rows[0];
    const result = await pool.query(
      'UPDATE users SET name=$1, email=$2, age=$3 WHERE id=$4 RETURNING *',
      [
        name ?? user.name,
        email ?? user.email,
        age !== undefined ? age : user.age,
        id,
      ]
    );

    await invalidateCache(id);
    res.json(result.rows[0]);
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'Email already exists.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// Delete user
app.delete('/users/:id', async (req, res) => {
  const id = parseInt(req.params.id, 10);

  try {
    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING *', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    await invalidateCache(id);
    res.json({ message: 'User deleted.', user: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// Start
initDB()
  .then(() => {
    app.listen(port, () => {
      console.log(`CRUD app listening on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err.message);
    process.exit(1);
  });
