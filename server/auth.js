const crypto = require('crypto');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || 'dummy_bot_token_for_dev_123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11';
const ADMIN_IDS = (process.env.ADMIN_USER_IDS || '123456789,demo_admin_id,admin').split(',').map(s => s.trim());

/**
 * Validates Telegram Mini App initData according to Telegram documentation:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 */
function verifyTelegramWebAppData(initDataString) {
  if (!initDataString) {
    return { valid: false, error: 'Empty initData' };
  }

  try {
    const urlParams = new URLSearchParams(initDataString);
    const hash = urlParams.get('hash');
    if (!hash) {
      return { valid: false, error: 'Missing hash in initData' };
    }

    urlParams.delete('hash');

    // Sort parameters alphabetically
    const params = [];
    for (const [key, val] of urlParams.entries()) {
      params.push(`${key}=${val}`);
    }
    params.sort();
    const dataCheckString = params.join('\n');

    // HMAC-SHA-256 signature calculation
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
    const calculatedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

    const isValid = calculatedHash === hash;

    let user = null;
    const userRaw = urlParams.get('user');
    if (userRaw) {
      try {
        user = JSON.parse(userRaw);
      } catch (e) {
        // ignore JSON parse error
      }
    }

    return {
      valid: isValid,
      user,
      isAdmin: user ? ADMIN_IDS.includes(String(user.id)) || ADMIN_IDS.includes(String(user.username)) : false
    };
  } catch (err) {
    return { valid: false, error: err.message };
  }
}

/**
 * Helper to generate a valid signed mock initData for testing / local demo
 */
function generateMockSignedInitData(userId = '123456789', username = 'minimal_admin', isAdmin = true) {
  const userObj = {
    id: isAdmin ? 123456789 : 987654321,
    first_name: isAdmin ? 'Admin' : 'Customer',
    username: username,
    language_code: 'ru'
  };

  const params = {
    auth_date: Math.floor(Date.now() / 1000).toString(),
    query_id: 'AAHdF6IQAAAAAN0XohD9K-8f',
    user: JSON.stringify(userObj)
  };

  const dataCheckString = Object.keys(params)
    .sort()
    .map(key => `${key}=${params[key]}`)
    .join('\n');

  const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
  const hash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');

  const query = new URLSearchParams(params);
  query.set('hash', hash);
  return query.toString();
}

module.exports = {
  verifyTelegramWebAppData,
  generateMockSignedInitData,
  ADMIN_IDS
};
