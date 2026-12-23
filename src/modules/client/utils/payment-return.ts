// Stripe can append parameters before the H5 hash or inside the route.
// Clean both before the router, login redirects and page-view tracking run.
export function cleanPaymentReturn(href: string, mobile: boolean) {
  const url = new URL(href);
  if (mobile && !url.hash.startsWith('#/')) return;
  const page = mobile ? new URL(url.origin + url.hash.slice(1)) : url;
  const path = page.pathname.replace(/\/$/, '');
  if (!['/orders/success', '/payment/success', '/payment/failure'].includes(path)) return;

  const failed = path === '/payment/failure' || [page, url].some(({ searchParams }) =>
    ['failed', 'canceled', 'cancelled'].includes(searchParams.get('redirect_status') ?? ''));
  for (const params of [page.searchParams, url.searchParams]) {
    for (const key of ['payment_intent_client_secret', 'payment_intent', 'redirect_status']) params.delete(key);
  }
  if (failed) page.searchParams.set('outcome', 'failed');
  page.pathname = '/orders/success';
  if (mobile) url.hash = page.pathname + page.search;
  if (url.href !== href) return url.href;
}

export function preparePaymentReturn(mobile: boolean) {
  const clean = cleanPaymentReturn(window.location.href, mobile);
  if (clean) window.history.replaceState(window.history.state, '', clean);
}
