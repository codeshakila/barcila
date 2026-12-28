import { z } from "zod";
import { line } from "./model";
export const field = z.string().trim().min(2).max(120);
export const address = z.object({
  street: field,
  city: field,
  state: field,
  zip: z.string().regex(/^\d{5}$/),
});
export const profile = z.object({
  email: z.email(),
  name: field,
  verified: z.boolean(),
  addresses: z.array(address),
  updates: z.boolean(),
});
export const checkout = z.object({
  email: z.email(),
  name: field,
  shipping: address,
  billing: address,
  lines: z.array(line).min(1),
  coupon: z.string(),
  payment: z.enum(["Demo card", "Demo declined"]),
});
export const order = z.object({
  id: z.string(),
  date: z.string(),
  total: z.number(),
  lines: z.array(line),
  status: z.string(),
});
export const coupon = z.object({ percent: z.number() });
export const ok = z.object({ ok: z.boolean() });
