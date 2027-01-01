import type { QueryClient } from "@tanstack/react-query";
import type { z } from "zod";
import { create } from "zustand";
import { ApiError, request } from "@/services/http";
import { ready } from "@/services/ready";
import { SessionStorageError, sessionStore } from "@/services/sessionStorage";
import { order, profile, type checkout } from "./contracts";
import { clearPurchasedBag, useShop } from "./store";
import { clearCheckoutDraft } from "./checkoutDraft";

type Submission =
  | { phase: "idle"; error?: string }
  | {
      phase:
        | "pending"
        | "checking"
        | "unknown"
        | "storage-unavailable"
        | "other-session";
    }
  | {
      phase: "confirmed";
      receipt: z.infer<typeof order>;
      name?: string;
      cleanupPending?: boolean;
    };

const storageKey = "bc-order-attempt";
const scopeFor = (email: string | null) =>
  email === null ? storageKey + ":guest" : storageKey + ":account:" + email;
let activeScope: string | undefined;
let trackingAttempt = false;

export const useOrderSubmission = create<Submission>(() => ({
  phase: "unknown",
}));
const state = useOrderSubmission.getState;
const set = (next: Submission) => useOrderSubmission.setState(next, true);
export const orderLocked = (s: Submission) =>
  s.phase === "pending" ||
  s.phase === "checking" ||
  s.phase === "other-session" ||
  s.phase === "unknown" ||
  (s.phase === "confirmed" && !!s.cleanupPending);

export function resetOrderNotice() {
  const submission = state();
  if (!orderLocked(submission) && submission.phase !== "storage-unavailable")
    set({ phase: "idle" });
}

function restoreAttempt(client: QueryClient) {
  set({ phase: "unknown" });
  void checkOrder(client);
}

// Keep unresolved references in their original account. In-flight operations
// retain the bag lock until they finish, then restore the active account.
export function changeOrderSession(client: QueryClient, email: string | null) {
  const scope = scopeFor(email);
  if (scope === activeScope) return;
  clearCheckoutDraft();
  activeScope = scope;
  const { phase } = state();
  if (phase !== "pending" && phase !== "checking") restoreAttempt(client);
}

// A response from a previous session must not overwrite a newer sign-in.
// The caller's finally block restarts recovery if the scope has changed.
async function verifiedScope(
  client: QueryClient,
  expected: string | undefined,
) {
  const user = await request("/users/me", profile.nullable(), {
    cache: "no-store",
  });
  if (expected !== activeScope) return;
  const email = user?.email ?? null;
  const current = scopeFor(email);
  if (expected && expected !== current) {
    changeOrderSession(client, email);
    client.setQueryData(["me"], user);
    return;
  }
  return current;
}

useShop.subscribe((next, previous) => {
  if (next.bag !== previous.bag || next.coupon !== previous.coupon)
    resetOrderNotice();
});

async function confirm(
  client: QueryClient,
  scope: string,
  receipt: z.infer<typeof order>,
  submittedBag?: ReturnType<typeof useShop.getState>["bag"],
  name?: string,
) {
  const sameAccount = scope === activeScope;
  const { bag } = useShop.getState();
  // Keep the reference if the account changed and the submitted bag is gone.
  if (!sameAccount && bag !== submittedBag) return;
  // Compare under the same lock as other tabs' edits before clearing.
  let cleanupPending = !(await clearPurchasedBag(
    (latest) =>
      !latest.length ||
      (latest.length === receipt.lines.length &&
        receipt.lines.every((line) =>
          latest.some((v) => v.sku === line.sku && v.qty === line.qty),
        )),
  ));
  if (!cleanupPending) {
    try {
      sessionStore.remove(scope);
      trackingAttempt = false;
    } catch (error) {
      if (!(error instanceof SessionStorageError)) throw error;
      cleanupPending = true;
    }
  }
  if (scope === activeScope)
    set({ phase: "confirmed", receipt, name, cleanupPending });
  void client.invalidateQueries({ queryKey: ["orders"] });
}

export async function placeOrder(
  client: QueryClient,
  data: z.infer<typeof checkout>,
) {
  const scope = activeScope;
  if (!scope || state().phase !== "idle") return;
  const submittedBag = useShop.getState().bag;
  set({ phase: "pending" });

  try {
    // The sign-in response may have been lost after the session changed.
    if ((await verifiedScope(client, scope)) !== scope || scope !== activeScope)
      return;
    let key: string;
    try {
      const previousKey = sessionStore.get(scope);
      key = previousKey ?? crypto.randomUUID();
      if (!previousKey) sessionStore.set(scope, key);
      trackingAttempt = true;
    } catch (error) {
      set(
        error instanceof SessionStorageError
          ? { phase: trackingAttempt ? "unknown" : "storage-unavailable" }
          : {
              phase: "idle",
              error: "Couldn’t create your order reference. Try again.",
            },
      );
      return;
    }

    try {
      const receipt = await request("/orders", order, {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: JSON.stringify(data),
      });
      await confirm(client, scope, receipt, submittedBag, data.name);
    } catch (error) {
      if (error instanceof ApiError && [400, 402, 422].includes(error.status)) {
        sessionStore.remove(scope);
        trackingAttempt = false;
        if (scope === activeScope)
          set({
            phase: "idle",
            error:
              error.status === 402
                ? "Payment declined. Go back and choose Demo card."
                : "Order rejected. Check your bag and details.",
          });
      } else if (scope === activeScope) {
        set({ phase: "unknown" });
      }
    }
  } catch (error) {
    if (scope === activeScope)
      set({
        phase:
          error instanceof SessionStorageError && !trackingAttempt
            ? "storage-unavailable"
            : "unknown",
      });
  } finally {
    if (scope !== activeScope) restoreAttempt(client);
  }
}

export async function checkOrder(client: QueryClient) {
  const previous = state();
  const confirmed =
    previous.phase === "confirmed" && previous.cleanupPending
      ? previous
      : undefined;
  if (
    previous.phase !== "unknown" &&
    previous.phase !== "storage-unavailable" &&
    !confirmed
  )
    return;
  set({ phase: "checking" });
  let scope = activeScope;
  try {
    if (confirmed && scope) {
      await confirm(
        client,
        scope,
        confirmed.receipt,
        undefined,
        confirmed.name,
      );
      return;
    }
    // An existing attempt can still be looked up with read-only storage.
    const legacy = sessionStore.get(storageKey);
    trackingAttempt = !!legacy || sessionStore.hasPrefix(storageKey + ":");
    if (!(await ready)) throw Error("Order lookup unavailable");
    const currentScope = await verifiedScope(client, scope);
    if (!currentScope || scope !== activeScope) return;
    scope = activeScope = currentScope;
    if (legacy && !sessionStore.get(scope)) sessionStore.set(scope, legacy);
    if (legacy) sessionStore.remove(storageKey);
    const key = sessionStore.get(scope);
    if (!key) {
      // Guest and account sessions share one persisted bag. Do not expose
      // another session's receipt or let that session's bag be resubmitted.
      if (trackingAttempt) {
        set({ phase: "other-session" });
        return;
      }
      const probe = storageKey + "-probe";
      sessionStore.set(probe, "1");
      sessionStore.remove(probe);
      set({ phase: "idle" });
      return;
    }
    const receipt = await request("/orders/attempt", order.nullable(), {
      headers: { "Idempotency-Key": key },
      cache: "no-store",
    });
    if (scope !== activeScope) return;
    if (receipt) await confirm(client, scope, receipt);
    // Keep the key for a retry in case the original POST is still in transit.
    else
      set({
        phase: "idle",
        error: "No order found. Review your details before trying again.",
      });
  } catch (error) {
    if (scope === activeScope)
      set(
        confirmed ?? {
          phase:
            error instanceof SessionStorageError && !trackingAttempt
              ? "storage-unavailable"
              : "unknown",
        },
      );
  } finally {
    if (scope !== activeScope) restoreAttempt(client);
  }
}
