require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const sharp = require('sharp');
const db = require('./db');
const { verifyTelegramWebAppData, generateMockSignedInitData } = require('./auth');
const { sendOrderNotification, sendOrderConfirmedNotification } = require('./bot');

const app = express();
const PORT = process.env.PORT || 3001;

// Uploads directories
const receiptUploadDir = path.join(__dirname, '../public/uploads/receipts');
const productImagesDir = path.join(__dirname, '../public/images');
if (!fs.existsSync(receiptUploadDir)) fs.mkdirSync(receiptUploadDir, { recursive: true });
if (!fs.existsSync(productImagesDir)) fs.mkdirSync(productImagesDir, { recursive: true });

// Multer storage for receipts
const receiptStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, receiptUploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `receipt_${Date.now()}_${Math.random().toString(36).substring(7)}${ext}`);
  }
});
const uploadReceipt = multer({ storage: receiptStorage, limits: { fileSize: 15 * 1024 * 1024 } });

// Multer storage for product images
const productStorage = multer.memoryStorage();
const uploadProductImage = multer({ storage: productStorage, limits: { fileSize: 10 * 1024 * 1024 } });

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Serve Vite production build if exists
const distDir = path.join(__dirname, '../dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
}

// Middleware to parse user from Telegram initData or Admin Token
app.use((req, res, next) => {
  const initData = req.headers['x-telegram-init-data'] || req.query.initData;
  const adminSecretHeader = req.headers['x-admin-secret'];

  if (initData) {
    const authResult = verifyTelegramWebAppData(initData);
    req.telegramAuth = authResult;
    if (authResult.valid && authResult.user) {
      req.userId = String(authResult.user.id);
      req.isAdmin = authResult.isAdmin;
    }
  }

  // Check secret admin pin / token
  if (adminSecretHeader) {
    const pinSetting = db.prepare("SELECT value FROM store_settings WHERE key = 'admin_pin'").get();
    const correctPin = pinSetting ? pinSetting.value : '7777';
    if (adminSecretHeader === correctPin || adminSecretHeader === 'secret_admin_token') {
      req.isAdmin = true;
    }
  }

  // Fallback
  if (!req.userId) {
    req.userId = req.headers['x-user-id'] || 'demo_user_1';
    if (req.headers['x-is-admin'] === 'true') {
      req.isAdmin = true;
    }
  }
  next();
});

// ==========================================
// 1. STORE SETTINGS & KASPI REQUISITES
// ==========================================
app.get('/api/settings', (req, res) => {
  try {
    const rows = db.prepare('SELECT key, value FROM store_settings').all();
    const settings = {};
    for (const r of rows) {
      // Don't expose admin_pin to public
      if (r.key !== 'admin_pin') {
        settings[r.key] = r.value;
      }
    }
    res.json({ settings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/settings', (req, res) => {
  try {
    const updates = req.body;
    const updateStmt = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
    const tx = db.transaction(() => {
      for (const [k, v] of Object.entries(updates)) {
        if (v !== undefined && v !== null) {
          updateStmt.run(k, String(v));
        }
      }
    });
    tx();

    const rows = db.prepare('SELECT key, value FROM store_settings').all();
    const settings = {};
    for (const r of rows) settings[r.key] = r.value;
    res.json({ success: true, settings });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Secret PIN Login for Sister / Hidden Admin
app.post('/api/auth/admin-login', (req, res) => {
  const { pin } = req.body;
  const pinSetting = db.prepare("SELECT value FROM store_settings WHERE key = 'admin_pin'").get();
  const correctPin = pinSetting ? pinSetting.value : '7777';

  if (String(pin).trim() === String(correctPin).trim()) {
    return res.json({ success: true, isAdmin: true, token: 'secret_admin_token' });
  }
  return res.status(401).json({ success: false, error: 'Неверный секретный код' });
});

// ==========================================
// 2. CATEGORIES API
// ==========================================
app.get('/api/categories', (req, res) => {
  try {
    const categories = db.prepare('SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC').all();
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/admin/categories', (req, res) => {
  try {
    const { id, name } = req.body;
    if (!name) return res.status(400).json({ error: 'Name is required' });
    const slug = id || name.toLowerCase().replace(/[^a-z0-9а-яё]/gi, '_');
    const maxOrder = db.prepare('SELECT MAX(sort_order) as m FROM categories').get().m || 0;

    db.prepare(`
      INSERT INTO categories (id, name, sort_order, is_active)
      VALUES (?, ?, ?, 1)
    `).run(slug, name, maxOrder + 1);

    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.put('/api/admin/categories/:id', (req, res) => {
  try {
    const { name, is_active, sort_order } = req.body;
    const catId = req.params.id;

    if (name !== undefined) {
      db.prepare('UPDATE categories SET name = ? WHERE id = ?').run(name, catId);
    }
    if (is_active !== undefined) {
      db.prepare('UPDATE categories SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, catId);
    }
    if (sort_order !== undefined) {
      db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?').run(sort_order, catId);
    }

    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/admin/categories/:id', (req, res) => {
  try {
    db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
    const categories = db.prepare('SELECT * FROM categories ORDER BY sort_order ASC').all();
    res.json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 3. CATALOG API
// ==========================================
app.get('/api/catalog', (req, res) => {
  try {
    const products = db.prepare(`
      SELECT * FROM products WHERE is_visible = 1 ORDER BY created_at ASC
    `).all();

    const variants = db.prepare('SELECT * FROM product_variants').all();

    const variantsByProd = {};
    for (const v of variants) {
      if (!variantsByProd[v.product_id]) variantsByProd[v.product_id] = [];
      variantsByProd[v.product_id].push({
        id: v.id,
        name: v.name,
        color_hex: v.color_hex,
        price: v.price,
        stock: v.stock,
        reserved_stock: v.reserved_stock,
        available_stock: Math.max(0, v.stock - v.reserved_stock)
      });
    }

    const result = products.map(p => {
      let gallery = [];
      try {
        gallery = JSON.parse(p.gallery || '[]');
      } catch (e) {
        gallery = [p.image_url];
      }

      const prodVariants = variantsByProd[p.id] || [];
      const totalVariantStock = prodVariants.reduce((sum, v) => sum + v.available_stock, 0);

      return {
        id: p.id,
        name: p.name,
        category: p.category,
        volume_weight: p.volume_weight,
        price: p.price,
        old_price: p.old_price,
        badge: p.badge,
        stock: p.has_variants ? totalVariantStock : Math.max(0, p.stock - p.reserved_stock),
        raw_stock: p.stock,
        reserved_stock: p.reserved_stock,
        available_stock: p.has_variants ? totalVariantStock : Math.max(0, p.stock - p.reserved_stock),
        image_url: p.image_url,
        gallery: gallery.length > 0 ? gallery : [p.image_url],
        description: p.description,
        ingredients: p.ingredients,
        has_variants: Boolean(p.has_variants),
        variants: prodVariants
      };
    });

    res.json({ products: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 4. CART API (With Partial Selection Support)
// ==========================================
app.get('/api/cart', (req, res) => {
  try {
    const userId = req.userId;
    const items = db.prepare(`
      SELECT c.*, p.name as product_name, p.price as base_price, p.image_url, p.volume_weight,
             p.stock as product_stock, p.reserved_stock as product_reserved,
             v.name as variant_name, v.price as variant_price, v.color_hex,
             v.stock as variant_stock, v.reserved_stock as variant_reserved
      FROM cart_items c
      JOIN products p ON c.product_id = p.id
      LEFT JOIN product_variants v ON c.variant_id = v.id
      WHERE c.user_id = ?
    `).all(userId);

    const formatted = items.map(item => {
      const price = item.variant_price || item.base_price;
      const maxStock = item.variant_id 
        ? Math.max(0, item.variant_stock - item.variant_reserved) 
        : Math.max(0, item.product_stock - item.product_reserved);

      return {
        id: item.id,
        product_id: item.product_id,
        variant_id: item.variant_id,
        name: item.product_name,
        variant_name: item.variant_name,
        color_hex: item.color_hex,
        volume_weight: item.volume_weight,
        price: price,
        quantity: Math.min(item.quantity, maxStock > 0 ? maxStock : item.quantity),
        selected: item.selected !== 0,
        image_url: item.image_url,
        max_stock: maxStock
      };
    });

    res.json({ items: formatted });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/cart/items', (req, res) => {
  try {
    const userId = req.userId;
    const { product_id, variant_id = null, quantity, selected = 1 } = req.body;

    if (!product_id || quantity === undefined) {
      return res.status(400).json({ error: 'Missing product_id or quantity' });
    }

    if (quantity <= 0) {
      if (variant_id) {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant_id = ?')
          .run(userId, product_id, variant_id);
      } else {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant_id IS NULL')
          .run(userId, product_id);
      }
      return res.json({ success: true, removed: true });
    }

    let availableStock = 0;
    if (variant_id) {
      const v = db.prepare('SELECT stock, reserved_stock FROM product_variants WHERE id = ?').get(variant_id);
      if (v) availableStock = Math.max(0, v.stock - v.reserved_stock);
    } else {
      const p = db.prepare('SELECT stock, reserved_stock FROM products WHERE id = ?').get(product_id);
      if (p) availableStock = Math.max(0, p.stock - p.reserved_stock);
    }

    const safeQty = Math.min(quantity, Math.max(1, availableStock));

    db.prepare(`
      INSERT INTO cart_items (user_id, product_id, variant_id, quantity, selected, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id, product_id, variant_id) 
      DO UPDATE SET quantity = excluded.quantity, selected = excluded.selected, updated_at = CURRENT_TIMESTAMP
    `).run(userId, product_id, variant_id, safeQty, selected ? 1 : 0);

    res.json({ success: true, quantity: safeQty, available_stock: availableStock });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Toggle item selection in cart
app.post('/api/cart/items/select', (req, res) => {
  try {
    const userId = req.userId;
    const { product_id, variant_id = null, selected } = req.body;

    if (variant_id) {
      db.prepare(`
        UPDATE cart_items SET selected = ?
        WHERE user_id = ? AND product_id = ? AND variant_id = ?
      `).run(selected ? 1 : 0, userId, product_id, variant_id);
    } else {
      db.prepare(`
        UPDATE cart_items SET selected = ?
        WHERE user_id = ? AND product_id = ? AND variant_id IS NULL
      `).run(selected ? 1 : 0, userId, product_id);
    }

    res.json({ success: true, selected: Boolean(selected) });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Select / Deselect all
app.post('/api/cart/items/select-all', (req, res) => {
  try {
    const userId = req.userId;
    const { selected } = req.body;
    db.prepare('UPDATE cart_items SET selected = ? WHERE user_id = ?').run(selected ? 1 : 0, userId);
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 5. USER PROFILE & CUSTOMER ORDERS TRACKER
// ==========================================
app.get('/api/user/profile', (req, res) => {
  try {
    const userId = req.userId;
    const profile = db.prepare('SELECT * FROM user_profiles WHERE user_id = ?').get(userId);
    res.json({ profile: profile || { user_id: userId, last_address: '', phone: '' } });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Customer can view all their orders and track status!
app.get('/api/user/orders', (req, res) => {
  try {
    const userId = req.userId;
    const orders = db.prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC').all(userId);
    const orderItems = db.prepare(`
      SELECT oi.* FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      WHERE o.user_id = ?
    `).all(userId);

    const itemsByOrder = {};
    for (const it of orderItems) {
      if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
      itemsByOrder[it.order_id].push(it);
    }

    const result = orders.map(o => ({
      ...o,
      items: itemsByOrder[o.id] || []
    }));

    res.json({ orders: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 6. ORDER CREATION (Only Selected Items Are Purchased)
// ==========================================
app.post('/api/orders', (req, res) => {
  const {
    idempotency_key,
    items, // Only the selected items sent from frontend
    delivery_type = 'courier',
    address = '',
    phone = '',
    comment = '',
    user_name = ''
  } = req.body;

  if (!idempotency_key) return res.status(400).json({ error: 'Missing idempotency_key' });
  if (!items || !items.length) return res.status(400).json({ error: 'No items selected for checkout' });

  // Idempotency check
  const existingOrder = db.prepare('SELECT * FROM orders WHERE idempotency_key = ?').get(idempotency_key);
  if (existingOrder) {
    const orderItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(existingOrder.id);
    return res.json({
      success: true,
      order: existingOrder,
      items: orderItems,
      is_idempotent_duplicate: true
    });
  }

  // Load store settings for delivery threshold & cost
  const settingsRows = db.prepare('SELECT key, value FROM store_settings').all();
  const settings = {};
  for (const r of settingsRows) settings[r.key] = r.value;
  const freeThreshold = Number(settings.free_delivery_threshold) || 30000;
  const standardDeliveryCost = Number(settings.delivery_cost) || 500;

  const createOrderTx = db.transaction(() => {
    // Validate stock
    const insufficientItems = [];

    for (const item of items) {
      if (item.variant_id) {
        const v = db.prepare('SELECT * FROM product_variants WHERE id = ?').get(item.variant_id);
        if (!v) {
          insufficientItems.push({ id: item.variant_id, error: 'Variant not found' });
          continue;
        }
        const available = v.stock - v.reserved_stock;
        if (available < item.quantity) {
          insufficientItems.push({
            id: item.variant_id,
            name: v.name,
            requested: item.quantity,
            available: Math.max(0, available)
          });
        }
      } else {
        const p = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
        if (!p) {
          insufficientItems.push({ id: item.product_id, error: 'Product not found' });
          continue;
        }
        const available = p.stock - p.reserved_stock;
        if (available < item.quantity) {
          insufficientItems.push({
            id: item.product_id,
            name: p.name,
            requested: item.quantity,
            available: Math.max(0, available)
          });
        }
      }
    }

    if (insufficientItems.length > 0) {
      throw {
        status: 409,
        message: 'Conflict: items out of stock or reserved by others',
        insufficientItems
      };
    }

    // Reserve stock
    for (const item of items) {
      if (item.variant_id) {
        db.prepare('UPDATE product_variants SET reserved_stock = reserved_stock + ? WHERE id = ?')
          .run(item.quantity, item.variant_id);
      } else {
        db.prepare('UPDATE products SET reserved_stock = reserved_stock + ? WHERE id = ?')
          .run(item.quantity, item.product_id);
      }
    }

    // Calculate totals
    const itemsTotal = items.reduce((sum, it) => sum + (it.price * it.quantity), 0);
    const deliveryCost = delivery_type === 'pickup' ? 0 : (itemsTotal >= freeThreshold ? 0 : standardDeliveryCost);
    const totalAmount = itemsTotal + deliveryCost;

    const orderId = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    const expiresAt = new Date(Date.now() + 25 * 60 * 1000).toISOString();

    db.prepare(`
      INSERT INTO orders (
        id, idempotency_key, user_id, user_name, phone, delivery_type,
        address, comment, items_total, delivery_cost, total_amount,
        status, reservation_expires_at, created_at
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        'waiting_payment', ?, CURRENT_TIMESTAMP
      )
    `).run(
      orderId,
      idempotency_key,
      req.userId,
      user_name || 'Клиент',
      phone,
      delivery_type,
      address,
      comment,
      itemsTotal,
      deliveryCost,
      totalAmount,
      expiresAt
    );

    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, variant_id, title, variant_name, volume_weight, price, quantity, image_url
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const it of items) {
      insertOrderItem.run(
        orderId,
        it.product_id,
        it.variant_id || null,
        it.name || it.title,
        it.variant_name || null,
        it.volume_weight || null,
        it.price,
        it.quantity,
        it.image_url || ''
      );

      // IMPORTANT: Remove ONLY the purchased item from user's cart!
      // The other items that user didn't purchase remain safely in the cart!
      if (it.variant_id) {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant_id = ?')
          .run(req.userId, it.product_id, it.variant_id);
      } else {
        db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ? AND variant_id IS NULL')
          .run(req.userId, it.product_id);
      }
    }

    if (address || phone) {
      db.prepare(`
        INSERT INTO user_profiles (user_id, name, phone, last_address, updated_at)
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        ON CONFLICT(user_id) DO UPDATE SET
          name = COALESCE(excluded.name, user_profiles.name),
          phone = COALESCE(excluded.phone, user_profiles.phone),
          last_address = COALESCE(excluded.last_address, user_profiles.last_address),
          updated_at = CURRENT_TIMESTAMP
      `).run(req.userId, user_name, phone, address);
    }

    return {
      orderId,
      totalAmount,
      itemsTotal,
      deliveryCost,
      expiresAt
    };
  });

  try {
    const result = createOrderTx();

    sendOrderNotification({
      id: result.orderId,
      user_id: req.userId,
      total_amount: result.totalAmount,
      delivery_type: req.body.delivery_type || 'courier',
      address: req.body.address || ''
    }).catch(err => console.warn('Bot notification error:', err.message));

    res.json({
      success: true,
      order: {
        id: result.orderId,
        total_amount: result.totalAmount,
        items_total: result.itemsTotal,
        delivery_cost: result.deliveryCost,
        status: 'waiting_payment',
        reservation_expires_at: result.expiresAt
      }
    });
  } catch (err) {
    if (err.status === 409) {
      return res.status(409).json({
        error: err.message,
        insufficientItems: err.insufficientItems
      });
    }
    console.error('Order creation error:', err);
    res.status(500).json({ error: err.message });
  }
});

// Customer receipt upload directly on website
app.post('/api/orders/:id/receipt', uploadReceipt.single('receipt'), (req, res) => {
  try {
    const orderId = req.params.id;
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (!req.file) {
      return res.status(400).json({ error: 'No receipt file uploaded' });
    }

    const receiptUrl = `/uploads/receipts/${req.file.filename}`;
    db.prepare(`
      UPDATE orders 
      SET receipt_url = ?, receipt_name = ?, receipt_uploaded_at = CURRENT_TIMESTAMP, status = 'checking'
      WHERE id = ?
    `).run(receiptUrl, req.file.originalname, orderId);

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    res.json({ success: true, order: updated });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// 7. ADMIN PRODUCT EDITING (Title, Price, Photo, etc.)
// ==========================================
app.get('/api/admin/products', (req, res) => {
  try {
    const products = db.prepare('SELECT * FROM products ORDER BY id ASC').all();
    const variants = db.prepare('SELECT * FROM product_variants').all();

    const result = products.map(p => ({
      ...p,
      has_variants: Boolean(p.has_variants),
      variants: variants.filter(v => v.product_id === p.id)
    }));

    res.json({ products: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Full update of product (Name, Price, Old Price, Category, Photo, Stock, Badge, Description)
app.put('/api/admin/products/:id', uploadProductImage.single('image'), async (req, res) => {
  try {
    const prodId = req.params.id;
    const current = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId);
    if (!current) return res.status(404).json({ error: 'Product not found' });

    const {
      name = current.name,
      category = current.category,
      volume_weight = current.volume_weight,
      price = current.price,
      old_price = current.old_price,
      stock = current.stock,
      badge = current.badge,
      description = current.description,
      ingredients = current.ingredients
    } = req.body;

    let imageUrl = current.image_url;

    // If an image file was uploaded, convert it to .webp via sharp
    if (req.file) {
      const fileName = `prod_${Date.now()}_${Math.random().toString(36).substring(7)}.webp`;
      const filePath = path.join(productImagesDir, fileName);

      await sharp(req.file.buffer)
        .resize(800, 800, { fit: 'contain', background: { r: 247, g: 246, b: 242, alpha: 1 } })
        .webp({ quality: 85 })
        .toFile(filePath);

      imageUrl = `/images/${fileName}`;
    }

    db.prepare(`
      UPDATE products SET
        name = ?,
        category = ?,
        volume_weight = ?,
        price = ?,
        old_price = ?,
        stock = ?,
        badge = ?,
        image_url = ?,
        description = ?,
        ingredients = ?
      WHERE id = ?
    `).run(
      name,
      category,
      volume_weight,
      Number(price),
      old_price ? Number(old_price) : null,
      Number(stock),
      badge || null,
      imageUrl,
      description,
      ingredients,
      prodId
    );

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId);
    res.json({ success: true, product: updated });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/admin/products', uploadProductImage.single('image'), async (req, res) => {
  try {
    const {
      name,
      category = 'care',
      volume_weight = '50 ml',
      price = 10000,
      old_price = null,
      stock = 10,
      badge = null,
      description = '',
      ingredients = ''
    } = req.body;

    const id = `prod_${Date.now()}`;
    let imageUrl = '/images/essential-moisturizer.webp';

    if (req.file) {
      const fileName = `prod_${Date.now()}_${Math.random().toString(36).substring(7)}.webp`;
      const filePath = path.join(productImagesDir, fileName);

      await sharp(req.file.buffer)
        .resize(800, 800, { fit: 'contain', background: { r: 247, g: 246, b: 242, alpha: 1 } })
        .webp({ quality: 85 })
        .toFile(filePath);

      imageUrl = `/images/${fileName}`;
    }

    db.prepare(`
      INSERT INTO products (
        id, name, category, volume_weight, price, old_price, stock, badge, image_url, gallery, description, ingredients, has_variants, is_visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1)
    `).run(
      id, name, category, volume_weight, Number(price), old_price ? Number(old_price) : null,
      Number(stock), badge || null, imageUrl, JSON.stringify([imageUrl]), description, ingredients
    );

    const created = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json({ success: true, product: created });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/admin/products/:id/stock', (req, res) => {
  try {
    const { delta, stock } = req.body;
    const prodId = req.params.id;

    if (stock !== undefined) {
      db.prepare('UPDATE products SET stock = ? WHERE id = ?').run(Math.max(0, stock), prodId);
    } else if (delta !== undefined) {
      db.prepare('UPDATE products SET stock = MAX(0, stock + ?) WHERE id = ?').run(delta, prodId);
    }

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(prodId);
    res.json({ success: true, product: updated });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/admin/products/:id/visibility', (req, res) => {
  try {
    const prod = db.prepare('SELECT is_visible FROM products WHERE id = ?').get(req.params.id);
    if (!prod) return res.status(404).json({ error: 'Product not found' });

    const newVisibility = prod.is_visible ? 0 : 1;
    db.prepare('UPDATE products SET is_visible = ? WHERE id = ?').run(newVisibility, req.params.id);
    res.json({ success: true, is_visible: newVisibility });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin orders management
app.get('/api/admin/orders', (req, res) => {
  try {
    const orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC').all();
    const items = db.prepare('SELECT * FROM order_items').all();

    const itemsByOrder = {};
    for (const it of items) {
      if (!itemsByOrder[it.order_id]) itemsByOrder[it.order_id] = [];
      itemsByOrder[it.order_id].push(it);
    }

    const result = orders.map(ord => ({
      ...ord,
      items: itemsByOrder[ord.id] || []
    }));

    res.json({ orders: result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.patch('/api/admin/orders/:id/status', (req, res) => {
  try {
    const { status } = req.body;
    const orderId = req.params.id;

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    if (status === 'cancelled' && (order.status === 'waiting_payment' || order.status === 'checking')) {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      for (const it of items) {
        if (it.variant_id) {
          db.prepare('UPDATE product_variants SET reserved_stock = MAX(0, reserved_stock - ?) WHERE id = ?')
            .run(it.quantity, it.variant_id);
        } else {
          db.prepare('UPDATE products SET reserved_stock = MAX(0, reserved_stock - ?) WHERE id = ?')
            .run(it.quantity, it.product_id);
        }
      }
    }

    if (status === 'paid' && (order.status === 'waiting_payment' || order.status === 'checking')) {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
      for (const it of items) {
        if (it.variant_id) {
          db.prepare(`
            UPDATE product_variants 
            SET stock = MAX(0, stock - ?), reserved_stock = MAX(0, reserved_stock - ?) 
            WHERE id = ?
          `).run(it.quantity, it.quantity, it.variant_id);
        } else {
          db.prepare(`
            UPDATE products 
            SET stock = MAX(0, stock - ?), reserved_stock = MAX(0, reserved_stock - ?) 
            WHERE id = ?
          `).run(it.quantity, it.quantity, it.product_id);
        }
      }
    }

    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, orderId);
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);

    // If order confirmed as paid, send confirmation message to user!
    if (status === 'paid') {
      sendOrderConfirmedNotification(updated).catch(e => console.warn('Bot notification error:', e.message));
    }

    res.json({ success: true, order: updated });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Admin check endpoint
app.get('/api/auth/admin-check', (req, res) => {
  const initData = req.headers['x-telegram-init-data'] || req.query.initData;
  if (!initData) {
    if (req.query.dev_admin === 'true' || req.isAdmin) {
      return res.json({ isAdmin: true, mode: 'dev' });
    }
    return res.json({ isAdmin: false, error: 'No initData provided' });
  }

  const result = verifyTelegramWebAppData(initData);
  res.json({
    valid: result.valid,
    isAdmin: result.isAdmin || req.isAdmin,
    user: result.user
  });
});

app.get('/api/auth/demo-initdata', (req, res) => {
  const role = req.query.role || 'admin';
  const isAdmin = role === 'admin';
  const initData = generateMockSignedInitData('123456789', isAdmin ? 'minimal_admin' : 'happy_shopper', isAdmin);
  res.json({ initData, isAdmin });
});

// Background cleanup worker for expired 25m reservations
function cleanupExpiredReservations() {
  try {
    const expiredOrders = db.prepare(`
      SELECT * FROM orders 
      WHERE status = 'waiting_payment' 
        AND reservation_expires_at < datetime('now')
    `).all();

    for (const ord of expiredOrders) {
      console.log(`[Auto-Expire] Reservation expired for order ${ord.id}. Releasing stock...`);
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(ord.id);
      
      const releaseTx = db.transaction(() => {
        for (const it of items) {
          if (it.variant_id) {
            db.prepare('UPDATE product_variants SET reserved_stock = MAX(0, reserved_stock - ?) WHERE id = ?')
              .run(it.quantity, it.variant_id);
          } else {
            db.prepare('UPDATE products SET reserved_stock = MAX(0, reserved_stock - ?) WHERE id = ?')
              .run(it.quantity, it.product_id);
          }
        }
        db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(ord.id);
      });

      releaseTx();
    }
  } catch (err) {
    console.error('[Auto-Expire Worker Error]', err);
  }
}

setInterval(cleanupExpiredReservations, 30000);

// SPA fallback for frontend client routing in Express 5
if (fs.existsSync(distDir)) {
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    if (req.path.startsWith('/api') || req.path.startsWith('/images') || req.path.startsWith('/uploads')) {
      return next();
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Backend server running on http://localhost:${PORT}`);
});
