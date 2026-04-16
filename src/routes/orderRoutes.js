const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../database');
const authMiddleware = require('../middleware/authMiddleware');
const { createAioCheckoutPayload, queryTradeInfo } = require('../services/ecpayService');

const router = express.Router();

router.use(authMiddleware);

function generateOrderNo() {
  const now = new Date();
  const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
  const random = uuidv4().slice(0, 5).toUpperCase();
  return `ORD-${dateStr}-${random}`;
}

function getOrderForUser(orderId, userId) {
  return db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(orderId, userId);
}

function getOrderItems(orderId) {
  return db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
}

function parseEcpayPaymentDate(raw) {
  if (!raw) return null;
  const normalized = String(raw).replace(/\//g, '-');
  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function resolveVerificationState(order, queryResult) {
  const rtnCode = queryResult.RtnCode !== undefined && queryResult.RtnCode !== null
    ? String(queryResult.RtnCode)
    : null;
  const rtnMsg = String(queryResult.RtnMsg || '');
  const tradeStatus = String(queryResult.TradeStatus || '');

  if (tradeStatus === '1') {
    const tradeAmount = Number.parseInt(queryResult.TradeAmt || '', 10);
    if (!Number.isNaN(tradeAmount) && tradeAmount !== order.total_amount) {
      return {
        type: 'amount_mismatch',
        status: order.status,
        paymentResult: 'amount_mismatch',
        paymentCode: rtnCode || tradeStatus,
        message: '綠界回傳金額與訂單金額不一致',
      };
    }

    return {
      type: 'verified',
      status: 'paid',
      paymentResult: 'paid',
      paymentCode: rtnCode || tradeStatus,
      message: '付款成功',
    };
  }

  if (tradeStatus === '0') {
    return {
      type: 'verified',
      status: order.status,
      paymentResult: 'pending',
      paymentCode: rtnCode || tradeStatus,
      message: '尚未確認付款完成，請稍後再查詢',
    };
  }

  if (rtnCode === '0' && /(失敗|failed|拒絕|decline)/i.test(rtnMsg)) {
    return {
      type: 'verified',
      status: 'failed',
      paymentResult: 'failed',
      paymentCode: rtnCode,
      message: '付款失敗',
    };
  }

  return {
    type: 'verified',
    status: order.status,
    paymentResult: 'pending',
    paymentCode: rtnCode || tradeStatus || null,
    message: '尚未確認付款完成，請稍後再查詢',
  };
}

/**
 * @openapi
 * /api/orders:
 *   post:
 *     summary: 從購物車建立訂單
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [recipientName, recipientEmail, recipientAddress]
 *             properties:
 *               recipientName:
 *                 type: string
 *               recipientEmail:
 *                 type: string
 *                 format: email
 *               recipientAddress:
 *                 type: string
 *     responses:
 *       201:
 *         description: 訂單建立成功
 *       400:
 *         description: 購物車為空或庫存不足或收件資訊缺失
 */
router.post('/', (req, res) => {
  const { recipientName, recipientEmail, recipientAddress } = req.body;
  const userId = req.user.userId;

  if (!recipientName || !recipientEmail || !recipientAddress) {
    return res.status(400).json({
      data: null,
      error: 'VALIDATION_ERROR',
      message: '收件人姓名、Email 和地址為必填欄位'
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(recipientEmail)) {
    return res.status(400).json({
      data: null,
      error: 'VALIDATION_ERROR',
      message: 'Email 格式不正確'
    });
  }

  const cartItems = db.prepare(
    `SELECT ci.id, ci.product_id, ci.quantity,
            p.name as product_name, p.price as product_price, p.stock as product_stock
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.user_id = ?`
  ).all(userId);

  if (cartItems.length === 0) {
    return res.status(400).json({
      data: null,
      error: 'CART_EMPTY',
      message: '購物車為空'
    });
  }

  const insufficientItems = cartItems.filter(item => item.quantity > item.product_stock);
  if (insufficientItems.length > 0) {
    const names = insufficientItems.map(i => i.product_name).join(', ');
    return res.status(400).json({
      data: null,
      error: 'STOCK_INSUFFICIENT',
      message: `以下商品庫存不足：${names}`
    });
  }

  const totalAmount = cartItems.reduce(
    (sum, item) => sum + item.product_price * item.quantity, 0
  );

  const orderId = uuidv4();
  const orderNo = generateOrderNo();

  const createOrder = db.transaction(() => {
    db.prepare(
      `INSERT INTO orders (id, order_no, user_id, recipient_name, recipient_email, recipient_address, total_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(orderId, orderNo, userId, recipientName, recipientEmail, recipientAddress, totalAmount);

    const insertItem = db.prepare(
      `INSERT INTO order_items (id, order_id, product_id, product_name, product_price, quantity)
       VALUES (?, ?, ?, ?, ?, ?)`
    );

    const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const item of cartItems) {
      insertItem.run(uuidv4(), orderId, item.product_id, item.product_name, item.product_price, item.quantity);
      updateStock.run(item.quantity, item.product_id);
    }

    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(userId);
  });

  createOrder();

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  const orderItems = db.prepare(
    'SELECT product_name, product_price, quantity FROM order_items WHERE order_id = ?'
  ).all(orderId);

  res.status(201).json({
    data: {
      id: order.id,
      order_no: order.order_no,
      total_amount: order.total_amount,
      status: order.status,
      items: orderItems,
      created_at: order.created_at
    },
    error: null,
    message: '訂單建立成功'
  });
});

/**
 * @openapi
 * /api/orders:
 *   get:
 *     summary: 自己的訂單列表
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', (req, res) => {
  const orders = db.prepare(
    `SELECT id, order_no, total_amount, status, merchant_trade_no, payment_provider, created_at
     FROM orders
     WHERE user_id = ?
     ORDER BY created_at DESC`
  ).all(req.user.userId);

  res.json({
    data: { orders },
    error: null,
    message: '成功'
  });
});

/**
 * @openapi
 * /api/orders/{id}:
 *   get:
 *     summary: 訂單詳情
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id', (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.userId);

  if (!order) {
    return res.status(404).json({ data: null, error: 'NOT_FOUND', message: '訂單不存在' });
  }

  const items = getOrderItems(order.id);

  res.json({
    data: { ...order, items },
    error: null,
    message: '成功'
  });
});

router.post('/:id/payment/ecpay/initiate', (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.userId);
  if (!order) {
    return res.status(404).json({ data: null, error: 'NOT_FOUND', message: '訂單不存在' });
  }

  if (order.status !== 'pending') {
    return res.status(400).json({
      data: null,
      error: 'INVALID_STATUS',
      message: '訂單狀態不是 pending，無法發起付款'
    });
  }

  const items = getOrderItems(order.id);
  if (items.length === 0) {
    return res.status(400).json({
      data: null,
      error: 'ORDER_ITEMS_EMPTY',
      message: '訂單無商品明細，無法發起付款'
    });
  }

  const payload = createAioCheckoutPayload({ order, items });

  db.prepare(
    `UPDATE orders
     SET payment_provider = ?,
         merchant_trade_no = COALESCE(merchant_trade_no, ?),
         payment_last_result = CASE
           WHEN payment_last_result IS NULL THEN 'pending'
           ELSE payment_last_result
         END
     WHERE id = ?`
  ).run('ecpay', payload.merchantTradeNo, order.id);

  res.json({
    data: {
      provider: 'ecpay',
      method: 'POST',
      action: payload.actionUrl,
      fields: payload.fields,
      merchant_trade_no: payload.merchantTradeNo,
    },
    error: null,
    message: '綠界付款參數已建立'
  });
});

router.post('/:id/payment/ecpay/verify', async (req, res) => {
  const order = getOrderForUser(req.params.id, req.user.userId);
  if (!order) {
    return res.status(404).json({ data: null, error: 'NOT_FOUND', message: '訂單不存在' });
  }

  if (!order.merchant_trade_no) {
    return res.status(400).json({
      data: null,
      error: 'PAYMENT_NOT_INITIATED',
      message: '訂單尚未建立綠界交易'
    });
  }

  if (order.status === 'paid') {
    const paidOrder = getOrderForUser(order.id, req.user.userId);
    return res.json({
      data: { ...paidOrder, items: getOrderItems(order.id) },
      error: null,
      message: '訂單已付款'
    });
  }

  const nowIso = new Date().toISOString();

  try {
    const queryResult = await queryTradeInfo(order.merchant_trade_no);
    const resolution = resolveVerificationState(order, queryResult);

    if (resolution.type === 'amount_mismatch') {
      db.prepare(
        `UPDATE orders
         SET payment_last_query_at = ?,
             payment_last_result = ?,
             payment_last_code = ?
         WHERE id = ?`
      ).run(nowIso, resolution.paymentResult, resolution.paymentCode, order.id);

      return res.status(409).json({
        data: null,
        error: 'PAYMENT_AMOUNT_MISMATCH',
        message: resolution.message
      });
    }

    const paidAt = resolution.status === 'paid'
      ? parseEcpayPaymentDate(queryResult.PaymentDate) || nowIso
      : null;

    db.prepare(
      `UPDATE orders
       SET status = ?,
           payment_provider = ?,
           ecpay_trade_no = COALESCE(?, ecpay_trade_no),
           paid_at = CASE WHEN ? = 'paid' THEN ? ELSE paid_at END,
           payment_last_query_at = ?,
           payment_last_result = ?,
           payment_last_code = ?
       WHERE id = ?`
    ).run(
      resolution.status,
      'ecpay',
      queryResult.TradeNo || null,
      resolution.status,
      paidAt,
      nowIso,
      resolution.paymentResult,
      resolution.paymentCode,
      order.id
    );

    const updated = getOrderForUser(order.id, req.user.userId);
    const items = getOrderItems(order.id);

    res.json({
      data: {
        ...updated,
        items,
        verification: {
          rtn_code: queryResult.RtnCode || null,
          rtn_msg: queryResult.RtnMsg || null,
          trade_status: queryResult.TradeStatus || null,
          trade_no: queryResult.TradeNo || null,
          payment_date: queryResult.PaymentDate || null,
          trade_amt: queryResult.TradeAmt || null,
        },
      },
      error: null,
      message: resolution.message
    });
  } catch (error) {
    db.prepare(
      `UPDATE orders
       SET payment_last_query_at = ?,
           payment_last_result = ?,
           payment_last_code = ?
       WHERE id = ?`
    ).run(nowIso, 'query_failed', error.status ? String(error.status) : null, order.id);

    res.status(502).json({
      data: null,
      error: 'PAYMENT_QUERY_FAILED',
      message: '無法查詢綠界付款狀態，請稍後再試'
    });
  }
});

module.exports = router;
