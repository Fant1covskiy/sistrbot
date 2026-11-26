const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dbPath = path.join(__dirname, '../data/shop.db');
const dataDir = path.dirname(dbPath);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

// Enable WAL mode for high concurrency
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

// Initialize schema
db.exec(`
  CREATE TABLE IF NOT EXISTS categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    sort_order INTEGER DEFAULT 0,
    is_active INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS store_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    volume_weight TEXT,
    price INTEGER NOT NULL,
    old_price INTEGER,
    badge TEXT,
    stock INTEGER NOT NULL DEFAULT 0,
    reserved_stock INTEGER NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL,
    gallery TEXT, -- JSON array of image URLs
    description TEXT,
    ingredients TEXT,
    has_variants INTEGER DEFAULT 0,
    is_visible INTEGER DEFAULT 1,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS product_variants (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL,
    name TEXT NOT NULL,
    color_hex TEXT,
    price INTEGER NOT NULL,
    stock INTEGER NOT NULL DEFAULT 0,
    reserved_stock INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    quantity INTEGER NOT NULL DEFAULT 1,
    selected INTEGER NOT NULL DEFAULT 1,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id, variant_id)
  );

  CREATE TABLE IF NOT EXISTS user_profiles (
    user_id TEXT PRIMARY KEY,
    name TEXT,
    phone TEXT,
    last_address TEXT,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    idempotency_key TEXT UNIQUE NOT NULL,
    user_id TEXT NOT NULL,
    user_name TEXT,
    phone TEXT NOT NULL,
    delivery_type TEXT NOT NULL, -- 'courier' or 'pickup'
    address TEXT,
    comment TEXT,
    items_total INTEGER NOT NULL,
    delivery_cost INTEGER NOT NULL DEFAULT 0,
    total_amount INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting_payment', -- 'waiting_payment', 'checking', 'paid', 'cancelled'
    receipt_url TEXT,
    receipt_name TEXT,
    receipt_uploaded_at DATETIME,
    reservation_expires_at DATETIME NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    title TEXT NOT NULL,
    variant_name TEXT,
    volume_weight TEXT,
    price INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    image_url TEXT,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`);

// Migration: check if 'selected' column exists in cart_items
try {
  const tableInfo = db.prepare('PRAGMA table_info(cart_items)').all();
  const hasSelected = tableInfo.some(col => col.name === 'selected');
  if (!hasSelected) {
    db.prepare('ALTER TABLE cart_items ADD COLUMN selected INTEGER NOT NULL DEFAULT 1').run();
  }
} catch (e) {
  // Column might already exist
}

// Seed categories if empty
const catCount = db.prepare('SELECT count(*) as count FROM categories').get().count;
if (catCount === 0) {
  const insertCat = db.prepare('INSERT INTO categories (id, name, sort_order, is_active) VALUES (?, ?, ?, 1)');
  const defaultCats = [
    ['face', 'Лицо', 1],
    ['lips', 'Губы', 2],
    ['care', 'Уход', 3],
    ['sets', 'Наборы', 4],
    ['body', 'Тело', 5],
    ['hair', 'Волосы', 6]
  ];
  const catTx = db.transaction(() => {
    for (const [id, name, order] of defaultCats) {
      insertCat.run(id, name, order);
    }
  });
  catTx();
}

// Seed store settings if empty
const settingsCount = db.prepare('SELECT count(*) as count FROM store_settings').get().count;
if (settingsCount === 0) {
  const insertSetting = db.prepare('INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)');
  const defaultSettings = [
    ['kaspi_phone', '+7 (701) 555-44-33'],
    ['kaspi_name', 'Алия Б.'],
    ['kaspi_bank', 'Kaspi Gold / Halyk'],
    ['admin_pin', '7777'],
    ['free_delivery_threshold', '30000'],
    ['delivery_cost', '500'],
    ['pickup_address', 'г. Астана, ул. Достык, 16'],
    ['pickup_hours', 'Ежедневно с 10:00 до 21:00']
  ];
  const settingsTx = db.transaction(() => {
    for (const [k, v] of defaultSettings) {
      insertSetting.run(k, v);
    }
  });
  settingsTx();
}

// Seed initial products matching the screenshots
const count = db.prepare('SELECT count(*) as count FROM products').get().count;
if (count === 0) {
  console.log('Seeding initial products matching example screenshots...');

  const insertProduct = db.prepare(`
    INSERT INTO products (
      id, name, category, volume_weight, price, old_price, badge, 
      stock, reserved_stock, image_url, gallery, description, ingredients, has_variants, is_visible
    ) VALUES (
      @id, @name, @category, @volume_weight, @price, @old_price, @badge, 
      @stock, @reserved_stock, @image_url, @gallery, @description, @ingredients, @has_variants, @is_visible
    )
  `);

  const insertVariant = db.prepare(`
    INSERT INTO product_variants (id, product_id, name, color_hex, price, stock, reserved_stock)
    VALUES (@id, @product_id, @name, @color_hex, @price, @stock, @reserved_stock)
  `);

  const seedProducts = [
    {
      id: 'prod_1',
      name: 'ESSENTIAL MOISTURIZER',
      category: 'care',
      volume_weight: '50 ml',
      price: 12000,
      old_price: 14000,
      badge: 'NEW',
      stock: 14,
      reserved_stock: 0,
      image_url: '/images/essential-moisturizer.webp',
      gallery: JSON.stringify(['/images/essential-moisturizer.webp']),
      description: 'Глубоко увлажняющий крем с церамидами и скваланом. Восстанавливает естественный гидролипидный барьер, устраняет шелушения и придаёт коже естественное здоровое сияние на весь день.',
      ingredients: 'Water, Squalane, Glycerin, Ceramide NP, Caprylic/Capric Triglyceride, Sodium Hyaluronate, Panthenol, Tocopherol, Centella Asiatica Extract.',
      has_variants: 0,
      is_visible: 1
    },
    {
      id: 'prod_2',
      name: 'VELVET LIPSTICK',
      category: 'lips',
      volume_weight: '3.5 g',
      price: 9500,
      old_price: null,
      badge: 'BESTSELLER',
      stock: 10,
      reserved_stock: 0,
      image_url: '/images/velvet-lipstick.webp',
      gallery: JSON.stringify(['/images/velvet-lipstick.webp']),
      description: 'Помада с бархатным полуматовым финишем. Комфортная формула с маслами жожоба и ши не сушит губы и сохраняет насыщенный цвет до 8 часов.',
      ingredients: 'Dimethicone, Synthetic Wax, Jojoba Oil, Shea Butter, Tocopheryl Acetate, CI 77491, CI 77891, CI 15850.',
      has_variants: 0,
      is_visible: 1
    },
    {
      id: 'prod_3',
      name: 'CLARIFYING SERUM',
      category: 'care',
      volume_weight: '30 ml',
      price: 16800,
      old_price: null,
      badge: null,
      stock: 14,
      reserved_stock: 0,
      image_url: '/images/clarifying-serum.webp',
      gallery: JSON.stringify(['/images/clarifying-serum.webp']),
      description: 'Очищающая сыворотка с ниацинамидом 10% и цинком 1%. Сужает поры, регулирует выработку кожного себума и выравнивает тон лица без раздражения.',
      ingredients: 'Aqua, Niacinamide, Zinc PCA, Dimethyl Isosorbide, Tamarindus Indica Seed Gum, Xanthan Gum, Phenoxyethanol, Chlorphenesin.',
      has_variants: 0,
      is_visible: 1
    },
    {
      id: 'prod_4',
      name: 'SUNSCREEN SPF 50+',
      category: 'care',
      volume_weight: '50 ml',
      price: 14200,
      old_price: null,
      badge: null,
      stock: 0, // Out of stock as in screenshot!
      reserved_stock: 0,
      image_url: '/images/sunscreen-spf50.webp',
      gallery: JSON.stringify(['/images/sunscreen-spf50.webp']),
      description: 'Легкий солнцезащитный флюид с фотостабильными фильтрами нового поколения. Не оставляет белых следов и защищает от UVA/UVB лучей и синего света экранов.',
      ingredients: 'Water, Dibutyl Adipate, Propanediol, Diethylamino Hydroxybenzoyl Hexyl Benzoate, Polymethylsilsesquioxane, Ethylhexyl Triazone.',
      has_variants: 0,
      is_visible: 1
    },
    {
      id: 'prod_5',
      name: 'LIP TINT & SERUM SET',
      category: 'sets',
      volume_weight: '2 x 15 ml',
      price: 12500,
      old_price: null,
      badge: 'NEW',
      stock: 15,
      reserved_stock: 0,
      image_url: '/images/lip-tint-serum-set.webp',
      gallery: JSON.stringify([
        '/images/lip-tint-serum-set.webp',
        '/images/lip-tint-swatch.webp',
        '/images/lip-tint-texture.webp',
        '/images/lip-serum-mini.webp'
      ]),
      description: 'Питательный тинт и сыворотка для губ. Комплексный уход и стойкий природный пигмент, подстраивающийся под pH вашей кожи. В набор входит увлажняющая пептидная сыворотка и невесомый пигментированный тинт.',
      ingredients: 'Hydrogenated Polyisobutene, Diisostearyl Malate, Peptides Complex, Macadamia Ternifolia Seed Oil, Vitamin E, Hyaluronic Acid Spheres.',
      has_variants: 1,
      is_visible: 1
    },
    {
      id: 'prod_6',
      name: 'LIP TINT & SERUM MOISTURIZER',
      category: 'face',
      volume_weight: '50 ml',
      price: 12500,
      old_price: 15000,
      badge: '-15%',
      stock: 14,
      reserved_stock: 0,
      image_url: '/images/essential-moisturizer.webp',
      gallery: JSON.stringify(['/images/essential-moisturizer.webp']),
      description: 'Универсальный тонирующий увлажнитель для естественного макияжа без макияжа. Выравнивает тон и насыщает кожу антиоксидантами.',
      ingredients: 'Aqua, Camellia Sinensis Leaf Water, Butylene Glycol, Caprylic Triglyceride, Mica, Titanium Dioxide, Iron Oxides.',
      has_variants: 0,
      is_visible: 1
    }
  ];

  const seedVariants = [
    {
      id: 'var_5_rose',
      product_id: 'prod_5',
      name: '01 Rose',
      color_hex: '#C48380',
      price: 12500,
      stock: 8,
      reserved_stock: 0
    },
    {
      id: 'var_5_peach',
      product_id: 'prod_5',
      name: '02 Peach',
      color_hex: '#E29578',
      price: 12500,
      stock: 7,
      reserved_stock: 0
    },
    {
      id: 'var_5_berry',
      product_id: 'prod_5',
      name: '03 Berry',
      color_hex: '#6D213C',
      price: 12500,
      stock: 0, // Out of stock shade as in screenshot 2!
      reserved_stock: 0
    }
  ];

  const seedTx = db.transaction(() => {
    for (const p of seedProducts) {
      insertProduct.run(p);
    }
    for (const v of seedVariants) {
      insertVariant.run(v);
    }
    db.prepare(`
      INSERT OR REPLACE INTO user_profiles (user_id, name, phone, last_address)
      VALUES ('demo_user_1', 'Ержан', '+7 (707) 123-45-67', 'г. Астана, ул. Кабанбай батыра, д. 53')
    `).run();
  });

  seedTx();
  console.log('Database seeded successfully.');
}

module.exports = db;
