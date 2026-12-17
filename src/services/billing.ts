export const PRODUCT_IDS = {
  ALL_COLORS: import.meta.env.VITE_PRODUCT_ALL_COLORS || "copybook_all_colors",
  PREMIUM_ALL: import.meta.env.VITE_PRODUCT_PREMIUM_ALL || "copybook_premium_all",
};

/** Diagnostic build: native purchases are intentionally unavailable. */
export async function initializeBilling() {
  return false;
}

export async function purchaseProduct(
  _productId: string,
): Promise<{ ok: boolean; productIds: string[]; raw: null }> {
  throw new Error("Diagnostic build 已停用付費購買功能");
}

export async function restorePurchases() {
  return { restored: [] as string[] };
}
