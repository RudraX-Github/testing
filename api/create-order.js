const Razorpay = require('razorpay');

const PASS_AMOUNTS = {
  '299': 29900,
  '499': 49900,
  '999': 99900
};

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!keyId || !keySecret) {
    return res.status(401).json({ error: 'Razorpay credentials are not configured on the server.' });
  }

  try {
    const { pass, amount, currency = 'INR', receipt } = req.body || {};
    const finalAmount = PASS_AMOUNTS[String(pass)] || Number(amount);

    if (!Number.isFinite(finalAmount) || finalAmount < 100) {
      return res.status(400).json({ error: 'Invalid amount. Minimum order amount is 100 paise.' });
    }

    const razorpay = new Razorpay({
      key_id: keyId,
      key_secret: keySecret
    });

    const order = await razorpay.orders.create({
      amount: Math.round(finalAmount),
      currency,
      receipt: receipt || `rcpt_${Date.now()}`
    });

    return res.status(200).json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: keyId
    });
  } catch (err) {
    const statusCode = err && err.statusCode === 401 ? 401 : 500;
    return res.status(statusCode).json({
      error: (err && err.error && err.error.description) || err.message || 'Failed to create Razorpay order.'
    });
  }
};
