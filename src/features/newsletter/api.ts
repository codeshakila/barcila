import { z } from "zod";
import { request } from "@/services/http";
export const signup = z.object({ email: z.string().trim().pipe(z.email()) });
export function subscribe(data: z.infer<typeof signup>) {
  return request("/newsletter", z.object({ subscribed: z.literal(true) }), {
    method: "POST",
    body: JSON.stringify(data),
  });
}
