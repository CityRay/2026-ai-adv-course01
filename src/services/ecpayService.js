const crypto = require('crypto');

const STAGE_BASE_URL = 'https://payment-stage.ecpay.com.tw';
const PROD_BASE_URL = 'https://payment.ecpay.com.tw';
const DEFAULT_MERCHANT_ID = '3002607';
const DEFAULT_HASH_KEY = 'pwFHCqoQZGmho4w6';
const DEFAULT_HASH_IV = 'EkRm7iFT261dpevs';
const DEFAULT_RETURN_URL = 'https://example.com/ecpay/notify';

function resolveEcpayEnvironment() {
  return process.env.ECPAY_ENV === 'production' ? 'production' : 'staging';
}

function resolvePaymentBaseUrl() {
  return resolveEcpayEnvironment() === 'production' ? PROD_BASE_URL : STAGE_BASE_URL;
}

function resolveStoreBaseUrl() {
  const baseUrl = process.env.BASE_URL || 'http://localhost:3001';
  return baseUrl.replace(/\/$/, '');
}

function formatEcpayTradeDate(date = new Date()) {
  function pad(value) {
    return String(value).padStart(2, '0');
  }

  return [
    date.getFullYear(),
    '/',
    pad(date.getMonth() + 1),
    '/',
    pad(date.getDate()),
    ' ',
    pad(date.getHours()),
    ':',
    pad(date.getMinutes()),
    ':',
    pad(date.getSeconds()),
  ].join('');
}

function ecpayUrlEncode(value) {
  return encodeURIComponent(value)
    .replace(/%20/g, '+')
    .toLowerCase()
    .replace(/%2d/g, '-')
    .replace(/%5f/g, '_')
    .replace(/%2e/g, '.')
    .replace(/%21/g, '!')
    .replace(/%2a/g, '*')
    .replace(/%28/g, '(')
    .replace(/%29/g, ')')
    .replace(/~/g, '%7e');
}

function generateCheckMacValue(params, options = {}) {
  const hashKey = options.hashKey || process.env.ECPAY_HASH_KEY || DEFAULT_HASH_KEY;
  const hashIv = options.hashIv || process.env.ECPAY_HASH_IV || DEFAULT_HASH_IV;

  const sortedKeys = Object.keys(params)
    .filter((key) => key !== 'CheckMacValue' && params[key] !== undefined && params[key] !== null)
    .sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));

  const query = sortedKeys.map((key) => `${key}=${String(params[key])}`).join('&');
  const raw = `HashKey=${hashKey}&${query}&HashIV=${hashIv}`;

  return crypto.createHash('sha256').update(ecpayUrlEncode(raw)).digest('hex').toUpperCase();
}

function generateMerchantTradeNo(orderId) {
  const orderFragment = String(orderId || '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 8)
    .padEnd(8, '0');
  const timeFragment = String(Date.now()).slice(-10);
  return `FL${orderFragment}${timeFragment}`.slice(0, 20);
}

function normalizeItemName(rawName) {
  return String(rawName || '')
    .replace(/[#&=|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildItemName(items) {
  if (!Array.isArray(items) || items.length === 0) return 'FlowerLife商品';

  const joined = items
    .map((item) => {
      const name = normalizeItemName(item.product_name);
      return `${name || '商品'}x${item.quantity}`;
    })
    .join('#');

  return joined.slice(0, 200) || 'FlowerLife商品';
}

function createAioCheckoutPayload({ order, items }) {
  const merchantId = process.env.ECPAY_MERCHANT_ID || DEFAULT_MERCHANT_ID;
  const returnUrl = process.env.ECPAY_RETURN_URL || DEFAULT_RETURN_URL;
  const storeBaseUrl = resolveStoreBaseUrl();
  const merchantTradeNo = order.merchant_trade_no || generateMerchantTradeNo(order.id);

  const fields = {
    MerchantID: merchantId,
    MerchantTradeNo: merchantTradeNo,
    MerchantTradeDate: formatEcpayTradeDate(new Date()),
    PaymentType: 'aio',
    TotalAmount: String(order.total_amount),
    TradeDesc: 'Flower Life 訂單付款',
    ItemName: buildItemName(items),
    ReturnURL: returnUrl,
    ClientBackURL: `${storeBaseUrl}/orders/${order.id}?payment=returned`,
    ChoosePayment: 'Credit',
    EncryptType: '1',
  };

  fields.CheckMacValue = generateCheckMacValue(fields);

  return {
    merchantTradeNo,
    actionUrl: `${resolvePaymentBaseUrl()}/Cashier/AioCheckOut/V5`,
    fields,
  };
}

function parseQueryTradeInfoResponse(body) {
  const result = {};
  const params = new URLSearchParams(body);
  for (const [key, value] of params.entries()) {
    result[key] = value;
  }
  return result;
}

async function queryTradeInfo(merchantTradeNo) {
  if (!merchantTradeNo) {
    throw new Error('merchantTradeNo is required');
  }

  if (typeof fetch !== 'function') {
    throw new Error('fetch is not available in current runtime');
  }

  const requestPayload = {
    MerchantID: process.env.ECPAY_MERCHANT_ID || DEFAULT_MERCHANT_ID,
    MerchantTradeNo: merchantTradeNo,
    TimeStamp: String(Math.floor(Date.now() / 1000)),
  };
  requestPayload.CheckMacValue = generateCheckMacValue(requestPayload);

  const response = await fetch(`${resolvePaymentBaseUrl()}/Cashier/QueryTradeInfo/V5`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(requestPayload).toString(),
  });

  const text = await response.text();
  if (!response.ok) {
    const error = new Error(`ECPAY_QUERY_HTTP_${response.status}`);
    error.status = response.status;
    error.responseBody = text;
    throw error;
  }

  return parseQueryTradeInfoResponse(text);
}

module.exports = {
  createAioCheckoutPayload,
  generateCheckMacValue,
  generateMerchantTradeNo,
  queryTradeInfo,
};
