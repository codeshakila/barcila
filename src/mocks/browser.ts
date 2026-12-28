import { setupWorker } from "msw/browser";
import { http, HttpResponse, delay } from "msw";
import { apiBase } from "@/app/config";
import { signup } from "@/features/newsletter/api";
import { handlers } from "./shop";
export const worker = setupWorker(
  ...handlers,
  http.post(apiBase + "/newsletter", async ({ request }) => {
    await delay(400);
    const body = await request.json().catch(() => null);
    return signup.safeParse(body).success
      ? HttpResponse.json({ subscribed: true })
      : HttpResponse.json({ message: "Invalid email" }, { status: 422 });
  }),
);
