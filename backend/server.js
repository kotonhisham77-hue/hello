const fs = require('fs');
const path = require('path');
const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 3000;

const frontendDir = path.join(__dirname, '..', 'frontend');
const dbPath = path.join(__dirname, 'auth.db');
const schemaPath = path.join(__dirname, 'schema.sql');
const db = new Database(dbPath);
db.pragma('foreign_keys = ON');

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(frontendDir));

// Initialize SQL schema from file
if (fs.existsSync(schemaPath)) {
  db.exec(fs.readFileSync(schemaPath, 'utf8'));
} else {
  throw new Error('schema.sql not found in backend folder.');
}

const insertUserStmt = db.prepare(
  'INSERT INTO users (email, password_hash) VALUES (?, ?)'
);
const findUserByEmailStmt = db.prepare(
  'SELECT id, email, password_hash FROM users WHERE email = ?'
);
const findUserByIdStmt = db.prepare(
  'SELECT id, email, created_at FROM users WHERE id = ?'
);

const listCartStmt = db.prepare(
  `SELECT id, product_key AS productKey, title, price, image_path AS imagePath, quantity, updated_at AS updatedAt
   FROM cart_items WHERE user_id = ? ORDER BY updated_at DESC`
);

const upsertCartStmt = db.prepare(
  `INSERT INTO cart_items (user_id, product_key, title, price, image_path, quantity)
   VALUES (@userId, @productKey, @title, @price, @imagePath, @quantity)
   ON CONFLICT(user_id, product_key) DO UPDATE SET
     quantity = cart_items.quantity + excluded.quantity,
     title = excluded.title,
     price = excluded.price,
     image_path = COALESCE(excluded.image_path, cart_items.image_path),
     updated_at = CURRENT_TIMESTAMP`
);

const setCartQtyStmt = db.prepare(
  `UPDATE cart_items SET quantity = @quantity, updated_at = CURRENT_TIMESTAMP
   WHERE id = @id AND user_id = @userId`
);

const deleteCartRowStmt = db.prepare(
  'DELETE FROM cart_items WHERE id = ? AND user_id = ?'
);

const clearCartStmt = db.prepare('DELETE FROM cart_items WHERE user_id = ?');

function cartSummaryForUser(userId) {
  const items = listCartStmt.all(userId);
  let subtotal = 0;
  let totalQty = 0;
  for (const row of items) {
    subtotal += row.price * row.quantity;
    totalQty += row.quantity;
  }
  return { items, subtotal, totalQty };
}

// Routes
app.post('/api/register', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Check if user exists
    const existingUser = findUserByEmailStmt.get(email.trim().toLowerCase());
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user in SQLite
    insertUserStmt.run(email.trim().toLowerCase(), hashedPassword);

    res.status(201).json({ message: 'User created successfully' });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(400).json({ message: 'User already exists' });
    }
    res.status(500).json({ message: 'Server error' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // Find user
    const user = findUserByEmailStmt.get(email.trim().toLowerCase());
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Generate JWT
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    res.json({ token, message: 'Login successful' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Middleware to verify JWT
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ message: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) {
      return res.status(403).json({ message: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

app.get('/api/profile', authenticateToken, (req, res) => {
  const row = findUserByIdStmt.get(req.user.userId);
  if (!row) {
    return res.status(404).json({ message: 'User not found' });
  }
  res.json({
    user: {
      id: row.id,
      email: row.email,
      createdAt: row.created_at,
    },
    message: 'Profile loaded',
  });
});

app.get('/api/cart', authenticateToken, (req, res) => {
  try {
    const summary = cartSummaryForUser(req.user.userId);
    res.json(summary);
  } catch (e) {
    res.status(500).json({ message: 'Could not load cart' });
  }
});

app.post('/api/cart', authenticateToken, (req, res) => {
  try {
    const { productKey, title, price, imagePath, quantity } = req.body;
    if (!productKey || String(productKey).trim() === '' || !title || String(title).trim() === '') {
      return res.status(400).json({ message: 'productKey and title are required' });
    }
    const priceNum = Number(price);
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      return res.status(400).json({ message: 'Valid price is required' });
    }
    const qty = Math.min(99, Math.max(1, parseInt(quantity, 10) || 1));
    upsertCartStmt.run({
      userId: req.user.userId,
      productKey: String(productKey).trim(),
      title: String(title).trim(),
      price: priceNum,
      imagePath: imagePath ? String(imagePath) : null,
      quantity: qty,
    });
    res.status(201).json(cartSummaryForUser(req.user.userId));
  } catch (e) {
    res.status(500).json({ message: 'Could not update cart' });
  }
});

app.patch('/api/cart/:id', authenticateToken, (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ message: 'Invalid item id' });
    }
    const qty = parseInt(req.body.quantity, 10);
    if (!Number.isFinite(qty) || qty < 0) {
      return res.status(400).json({ message: 'Valid quantity is required' });
    }
    if (qty === 0) {
      deleteCartRowStmt.run(id, req.user.userId);
    } else {
      const info = setCartQtyStmt.run({
        quantity: Math.min(99, qty),
        id,
        userId: req.user.userId,
      });
      if (info.changes === 0) {
        return res.status(404).json({ message: 'Cart item not found' });
      }
    }
    res.json(cartSummaryForUser(req.user.userId));
  } catch (e) {
    res.status(500).json({ message: 'Could not update cart item' });
  }
});

app.delete('/api/cart/:id', authenticateToken, (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id)) {
      return res.status(400).json({ message: 'Invalid item id' });
    }
    const info = deleteCartRowStmt.run(id, req.user.userId);
    if (info.changes === 0) {
      return res.status(404).json({ message: 'Cart item not found' });
    }
    res.json(cartSummaryForUser(req.user.userId));
  } catch (e) {
    res.status(500).json({ message: 'Could not remove item' });
  }
});

app.delete('/api/cart', authenticateToken, (req, res) => {
  try {
    clearCartStmt.run(req.user.userId);
    res.json(cartSummaryForUser(req.user.userId));
  } catch (e) {
    res.status(500).json({ message: 'Could not clear cart' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});