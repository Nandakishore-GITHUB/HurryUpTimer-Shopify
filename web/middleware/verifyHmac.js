// web/middleware/verifyHmac.js
import crypto from 'crypto';

/**
 * Verifies that a request actually came from Shopify.
 * Shopify signs requests with your API secret — we re-compute
 * the signature and compare. If it doesn't match → reject.
 */
export function verifyShopifyHmac(req, res, next) {
  try {
    const hmacHeader = req.headers['x-shopify-hmac-sha256'];

    // If there's no HMAC header at all, reject immediately
    if (!hmacHeader) {
      return res.status(401).json({ error: 'Missing HMAC header' });
    }

    // Re-compute the expected HMAC using your secret + the raw request body
    const body = JSON.stringify(req.body);
    const expectedHmac = crypto
      .createHmac('sha256', process.env.SHOPIFY_API_SECRET)
      .update(body, 'utf8')
      .digest('base64');

    // Use timingSafeEqual to prevent timing attacks
    const hmacBuffer     = Buffer.from(hmacHeader);
    const expectedBuffer = Buffer.from(expectedHmac);

    if (
      hmacBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(hmacBuffer, expectedBuffer)
    ) {
      return res.status(401).json({ error: 'Invalid HMAC signature' });
    }

    next(); // ✅ Request is legit, continue
  } catch (err) {
    return res.status(401).json({ error: 'HMAC verification failed' });
  }
}
