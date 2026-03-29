import { getSessionShop } from '../helpers/sessionShop.js';

describe('getSessionShop', () => {
  test('returns shop from res.locals.shopify.session.shop', () => {
    const res = {
      locals: { shopify: { session: { shop: 'foo.myshopify.com' } } },
    };
    expect(getSessionShop(res)).toBe('foo.myshopify.com');
  });

  test('returns null when session is missing', () => {
    expect(getSessionShop({ locals: {} })).toBeNull();
  });
});
