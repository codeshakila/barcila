import { create } from "zustand";
import { useShop } from "./store";

export const blank = { street: "", city: "", state: "", zip: "" };
const initialDraft = {
  step: 0,
  same: true,
  shipping: blank,
  billing: blank,
  name: "",
  email: "",
  payment: "Demo card",
};

// Route changes during bag edits may unmount checkout. Keep personal details
// in memory only, independent of the persisted bag and its live totals.
export const useCheckoutDraft = create<typeof initialDraft>(() => initialDraft);
export const editDraft = useCheckoutDraft.setState;
export function clearCheckoutDraft() {
  editDraft(initialDraft, true);
}
useShop.subscribe((state, previous) => {
  if (previous.bag.length && !state.bag.length) clearCheckoutDraft();
});
