import { useMutation } from "@tanstack/react-query";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { IconButton } from "@/components/ui";
import { signup, subscribe } from "./api";
import { mockMode } from "@/app/config";
import { ready } from "@/services/ready";
export function Newsletter() {
  const [invalid, setInvalid] = useState(false);
  const mutation = useMutation({
    mutationFn: async (data: Parameters<typeof subscribe>[0]) => {
      if (!(await ready)) throw new Error("Offline");
      return subscribe(data);
    },
  });
  return (
    <section id="newsletter">
      <h2>
        Letters from <i>Barcila</i>
      </h2>
      <p>Seasonal campaigns, new arrivals and notes from the studio.</p>
      {mutation.isSuccess ? (
        <p role="status">
          {mockMode
            ? "Demo signup complete. No email was stored."
            : "Thank you for subscribing."}
        </p>
      ) : (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            const result = signup.safeParse(
              Object.fromEntries(new FormData(event.currentTarget)),
            );
            setInvalid(!result.success);
            if (result.success && !mutation.isPending)
              mutation.mutate(result.data);
          }}
        >
          <div className="flex border-b">
            <input
              className="w-full min-w-0"
              type="email"
              name="email"
              autoComplete="email"
              placeholder="Email address"
              aria-label="Email address"
              aria-invalid={invalid}
              aria-describedby="feedback"
              onChange={() => setInvalid(false)}
              required
            />
            <IconButton
              type="submit"
              label="Subscribe"
              disabled={mutation.isPending}
            >
              {mutation.isPending ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <ArrowRight />
              )}
            </IconButton>
          </div>
          <small id="feedback" role="status">
            {invalid
              ? "Enter a valid email address."
              : mutation.isError
                ? "We couldn’t subscribe you. Please try again."
                : mockMode
                  ? "Preview only. No emails will be sent."
                  : ""}
          </small>
        </form>
      )}
    </section>
  );
}
