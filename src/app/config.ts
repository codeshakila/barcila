export const brand = {
  name: "BARCILA",
  locale: "en-US",
  direction: "ltr",
  currency: "USD",
  season: "Fall / Winter 2026",
  shipping: "Complimentary shipping on orders over $150",
};
export const apiBase = (import.meta.env.VITE_API_BASE_URL || "/api/v1").replace(
  /\/$/,
  "",
);
export const mockMode = import.meta.env.VITE_ENABLE_MOCKS !== "false";
