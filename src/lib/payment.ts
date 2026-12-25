import { useSyncExternalStore } from "react";

const LAST_CHECKOUT_STORAGE_KEY = "ecocycle:lastCheckout";
const OBJECT_ID_PATTERN = /^[0-9a-fA-F]{24}$/;

export const CHECKOUT_UNCHECKED = "__ecocycle_checkout_unchecked__";

export type CheckoutReference = string | null | typeof CHECKOUT_UNCHECKED;

interface StoredCheckout {
  collectionRequestId: string;
  sessionId?: string;
}

export const rememberCheckoutRequest = (collectionRequestId: string, sessionId?: string): void => {
  try {
    const existing = readStoredCheckout();
    const payload: StoredCheckout = {
      collectionRequestId,
      sessionId: sessionId ?? existing?.sessionId,
    };
    window.sessionStorage.setItem(
      LAST_CHECKOUT_STORAGE_KEY,
      JSON.stringify(payload),
    );
  } catch {
    // Storage can be unavailable in private browsing. Checkout can still
    // proceed; the success page will simply have no local reference.
  }
};

const readStoredCheckout = (): StoredCheckout | null => {
  try {
    const raw = window.sessionStorage.getItem(LAST_CHECKOUT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCheckout>;
    const id = parsed.collectionRequestId;
    if (typeof id !== "string" || !OBJECT_ID_PATTERN.test(id)) return null;
    const sessionId = typeof parsed.sessionId === "string" && /^cs_[A-Za-z0-9_]+$/.test(parsed.sessionId)
      ? parsed.sessionId
      : undefined;
    return { collectionRequestId: id, sessionId };
  } catch {
    return null;
  }
};

export const readLastCheckoutRequestId = (): string | null => {
  return readStoredCheckout()?.collectionRequestId ?? null;
};

export const readLastCheckoutSessionId = (): string | null => {
  return readStoredCheckout()?.sessionId ?? null;
};

export const clearLastCheckoutRequest = (): void => {
  try {
    window.sessionStorage.removeItem(LAST_CHECKOUT_STORAGE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
};

const subscribeToCheckoutReference = (): (() => void) => () => undefined;

// useSyncExternalStore keeps the sessionStorage read outside of an effect,
// while still giving the server a stable snapshot during hydration.
export const useLastCheckoutRequestId = (): CheckoutReference =>
  useSyncExternalStore(
    subscribeToCheckoutReference,
    readLastCheckoutRequestId,
    () => CHECKOUT_UNCHECKED,
  );
