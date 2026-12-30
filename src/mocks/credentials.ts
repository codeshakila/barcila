import { sessionStore } from "@/services/sessionStorage";

// Only a verifier survives a refresh in this tab. The mock provides no access control.
async function derive(password: string, salt: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const result = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: encoder.encode(salt),
      hash: "SHA-256",
      iterations: 600000,
    },
    key,
    256,
  );
  return Array.from(new Uint8Array(result)).join(".");
}
export async function remember(email: string, password: string) {
  const salt = crypto.randomUUID();
  sessionStore.set(
    "bc-verifier:" + email,
    salt + ":" + (await derive(password, salt)),
  );
}
export async function matches(email: string, password: string) {
  const record = sessionStore.get("bc-verifier:" + email);
  if (!record) return email === "demo@example.com" && password === "Barcila26";
  const [salt, value] = record.split(":");
  return value === (await derive(password, salt));
}
