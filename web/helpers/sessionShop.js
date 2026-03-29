/**
 * Shop domain from the authenticated Shopify embedded session.
 * Admin routes must use this — never trust client-supplied shopDomain.
 */
export function getSessionShop(res) {
  return res.locals.shopify?.session?.shop ?? null;
}
