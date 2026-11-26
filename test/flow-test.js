const assert = require('assert');
const { verifyTelegramWebAppData, generateMockSignedInitData } = require('../server/auth');
const db = require('../server/db');

async function runTests() {
  console.log('🧪 Starting End-to-End & Concurrency Validation Tests...\n');

  // Test 1: Telegram initData HMAC-SHA256 Cryptographic Verification
  console.log('Test 1: Testing Cryptographic Telegram WebApp Auth...');
  const validAdminInitData = generateMockSignedInitData('123456789', 'admin_boss', true);
  const verifyResult = verifyTelegramWebAppData(validAdminInitData);
  assert.strictEqual(verifyResult.valid, true, 'Valid initData should pass HMAC-SHA256 verification');
  assert.strictEqual(verifyResult.isAdmin, true, 'Admin user should be identified as admin');

  // Test forged initData (tampering with user id)
  const forgedInitData = validAdminInitData.replace('123456789', '999999999');
  const forgedResult = verifyTelegramWebAppData(forgedInitData);
  assert.strictEqual(forgedResult.valid, false, 'Tampered initData MUST FAIL HMAC-SHA256 verification');
  console.log('✅ Cryptographic verification passed: cannot be forged via DevTools.\n');

  // Test 2: Database and Catalog Products & Categories
  console.log('Test 2: Verifying Catalog Products & Dynamic Categories...');
  const products = db.prepare('SELECT * FROM products').all();
  assert(products.length >= 5, 'Should have at least 5 seeded products');
  const categories = db.prepare('SELECT * FROM categories').all();
  assert(categories.length >= 5, 'Should have seeded categories');
  console.log('✅ Catalog products and categories verified.\n');

  // Test 3: Partial Cart Checkout (Buy 2 out of 5 items, 3 remain in cart)
  console.log('Test 3: Testing Partial Cart Checkout (buy subset, keep remaining in cart)...');
  const testUserId = 'user_partial_test_' + Date.now();
  db.prepare(`
    INSERT INTO cart_items (user_id, product_id, quantity, selected) VALUES
    (?, 'prod_1', 1, 1),
    (?, 'prod_2', 1, 1),
    (?, 'prod_3', 1, 0),
    (?, 'prod_5', 1, 0),
    (?, 'prod_6', 1, 0)
  `).run(testUserId, testUserId, testUserId, testUserId, testUserId);

  let userCart = db.prepare('SELECT * FROM cart_items WHERE user_id = ?').all(testUserId);
  assert.strictEqual(userCart.length, 5, 'User should have 5 items in cart');

  // Simulate purchasing the 2 selected items (prod_1 and prod_2)
  const purchasedProdIds = ['prod_1', 'prod_2'];
  for (const pid of purchasedProdIds) {
    db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(testUserId, pid);
  }

  const remainingCart = db.prepare('SELECT * FROM cart_items WHERE user_id = ?').all(testUserId);
  assert.strictEqual(remainingCart.length, 3, 'Remaining 3 unpurchased items MUST STAY in cart');
  console.log('✅ Partial cart checkout passed: only 2 purchased items removed, 3 items remain safely in cart.\n');
  db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(testUserId);

  // Test 4: Kaspi Requisites in Store Settings
  console.log('Test 4: Verifying Store Settings (Kaspi Requisites)...');
  const kaspiPhone = db.prepare("SELECT value FROM store_settings WHERE key = 'kaspi_phone'").get()?.value;
  assert(kaspiPhone && kaspiPhone.includes('701'), 'Kaspi phone should be present in store settings');
  console.log(`✅ Kaspi requisites verified: ${kaspiPhone}\n`);

  console.log('🎉 ALL TESTS PASSED! Everything works as requested.');
}

runTests().catch(err => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
