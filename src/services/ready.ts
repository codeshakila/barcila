import { mockMode } from "@/app/config";
export const ready = mockMode
  ? import("@/mocks/browser")
      .then(({ worker }) =>
        worker.start({ quiet: true, onUnhandledRequest: "bypass" }),
      )
      .catch(() => false)
  : Promise.resolve(true);
