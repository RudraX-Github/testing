const crypto = require('crypto');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keySecret) {
    return res.status(401).json({ error: 'Razorpay secret is not configured on the server.' });
  }

  const {
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature,
    attendee
  } = req.body || {};

  if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
    return res.status(400).json({ verified: false, error: 'Missing required payment verification fields.' });
  }

  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const actualBuf = Buffer.from(String(razorpay_signature), 'utf8');

  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return res.status(400).json({ verified: false, error: 'Invalid payment signature. Payment not verified.' });
  }

  let sheetSynced = false;
  const webhookUrl = (process.env.GOOGLE_SHEET_WEBHOOK_URL || '').trim();
  if (webhookUrl && !webhookUrl.includes('REPLACE_WITH_YOUR_DEPLOYMENT_ID')) {
    try {
      const payload = {
        timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
        name: (attendee && attendee.name) || '',
        phone: (attendee && attendee.phone) || '',
        email: (attendee && attendee.email) || '',
        role: (attendee && attendee.role) || '',
        program: (attendee && attendee.program) || '',
        amount_inr: (attendee && attendee.amount_inr) || '',
        event_date: (attendee && attendee.event_date) || '',
        order_id: razorpay_order_id,
        payment_id: razorpay_payment_id,
        status: 'PAID & VERIFIED'
      };

      const sheetRes = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow'
      });
      sheetSynced = sheetRes.ok;
    } catch (err) {
      console.error('Google Sheet sync failed:', err.message);
    }
  }

  return res.status(200).json({
    verified: true,
    sheet_synced: sheetSynced,
    order_id: razorpay_order_id,
    payment_id: razorpay_payment_id
  });
};
