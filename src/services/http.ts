import type { ZodType } from "zod";
import { apiBase } from "@/app/config";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function request<T>(
  path: string,
  schema: ZodType<T>,
  options: RequestInit = {},
): Promise<T> {
  const timeout = AbortSignal.timeout(10000);
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body) headers.set("Content-Type", "application/json");
  try {
    const response = await fetch(apiBase + path, {
      credentials: "same-origin",
      ...options,
      headers,
      signal: options.signal
        ? AbortSignal.any([timeout, options.signal])
        : timeout,
    });
    if (!response.ok) throw new ApiError(response.status, "Request failed");
    const parsed = schema.safeParse(await response.json());
    if (!parsed.success) throw new ApiError(502, "Invalid response");
    return parsed.data;
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error;
    throw new ApiError(timeout.aborted ? 408 : 0, "Service unavailable");
  }
}
