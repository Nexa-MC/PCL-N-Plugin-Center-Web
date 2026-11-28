// Restore public commerce only after the API and storefront are ready together.
export const commercialEntriesEnabled = false;

export function isCommercialPage(path: string) {
  return /^\/(?:plans|pricing|store|market|publisher|creator)(?:\/|$)/i.test(path);
}
