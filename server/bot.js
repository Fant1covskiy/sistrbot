const { Telegraf } = require('telegraf');
const fs = require('fs');
const path = require('path');
const https = require('https');
const db = require('./db');

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const WEBAPP_URL = process.env.WEBAPP_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:5173';

let bot = null;

if (BOT_TOKEN && BOT_TOKEN !== 'dummy_bot_token_for_dev_123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11') {
  try {
    bot = new Telegraf(BOT_TOKEN);

    bot.start((ctx) => {
      const name = ctx.from?.first_name || 'клиент';
      return ctx.reply(
        `✨ Здравствуйте, ${name}! Добро пожаловать в *MINIMAL BEAUTY*.\n\n` +
        `У нас вы найдете натуральный уход и премиальную косметику с чистым составом.\n\n` +
        `Нажмите кнопку ниже, чтобы открыть витрину:`,
        {
          parse_mode: 'Markdown',
          reply_markup: {
            inline_keyboard: [
              [
                {
                  text: '💄 Открыть каталог MINIMAL BEAUTY',
                  web_app: { url: WEBAPP_URL }
                }
              ]
            ]
          }
        }
      );
    });

    bot.launch().then(() => {
      console.log('Telegram Bot started successfully via Telegraf polling.');
    }).catch(err => {
      console.warn('Telegram Bot launch warning:', err.message);
    });

    process.once('SIGINT', () => bot.stop('SIGINT'));
    process.once('SIGTERM', () => bot.stop('SIGTERM'));
  } catch (err) {
    console.warn('Could not initialize Telegram bot:', err.message);
  }
} else {
  console.log('No TELEGRAM_BOT_TOKEN set or dev dummy used. Telegram Bot is in test/simulation mode.');
}

/**
 * Send order confirmation message with payment instructions to customer
 */
async function sendOrderNotification(order) {
  if (!bot) return false;
  try {
    const text = 
      `✨ *Ваш заказ #${order.id} оформлен!*\n\n` +
      `Сумма к оплате: *${order.total_amount.toLocaleString('ru-RU')} ₸*\n` +
      `Способ: *${order.delivery_type === 'courier' ? 'Курьерская доставка' : 'Самовывоз'}*\n` +
      (order.address ? `Адрес: _${order.address}_\n` : '') +
      `\n⏳ Бронь на складе действует *25 минут*.\n\n` +
      `📎 *Вы можете прикрепить чек об оплате прямо в приложении на экране заказа!*`;

    await bot.telegram.sendMessage(order.user_id, text, { parse_mode: 'Markdown' });
    return true;
  } catch (err) {
    console.warn(`Could not send Telegram message to user ${order.user_id}:`, err.message);
    return false;
  }
}

/**
 * Send notification when order is confirmed/paid by admin
 */
async function sendOrderConfirmedNotification(order) {
  if (!bot) return false;
  try {
    const text = 
      `🎉 *Заказ #${order.id} подтвержден!*\n\n` +
      `Оплата на сумму *${order.total_amount.toLocaleString('ru-RU')} ₸* успешно проверена менеджером.\n` +
      `📦 Товар собирается и готовится к отправке.\n` +
      (order.delivery_type === 'courier' 
        ? `🚚 Доставка будет осуществлена по адресу: _${order.address || 'Указанный адрес'}_.` 
        : `📍 Заказ готов к выдаче по адресу: _г. Астана, ул. Достык, 16_.\nЧасы работы: 10:00 - 21:00.`) +
      `\n\nСпасибо, что выбрали MINIMAL BEAUTY! 🤍`;

    await bot.telegram.sendMessage(order.user_id, text, { parse_mode: 'Markdown' });
    return true;
  } catch (err) {
    console.warn(`Could not send order confirmed message to user ${order.user_id}:`, err.message);
    return false;
  }
}

module.exports = {
  bot,
  sendOrderNotification,
  sendOrderConfirmedNotification
};
