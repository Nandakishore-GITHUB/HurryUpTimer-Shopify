export function getSessionShop(res) {
  return res.locals.shopify?.session?.shop ?? null;
}
