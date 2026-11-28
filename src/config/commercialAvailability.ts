export function isPaidPage(path: string) {
  return /^\/(?:plans|pricing|checkout|welcome)(?:\/|$)/i.test(path);
}

export function isPaidApi(path: string) {
  return /^\/api\/v1\/(?:billing(?:\/|$)|wallet(?:\/|$)|store\/wallet(?:\/|$)|publisher\/(?:revenue|withdrawals)(?:\/|$)|publisher\/products\/[^/]+\/discount\/?$|manage\/store\/(?:withdrawals|token-refunds|recharge-lots)(?:\/|$))/i.test(path)
    && path !== '/api/v1/wallet/deletion-disclosure';
}
