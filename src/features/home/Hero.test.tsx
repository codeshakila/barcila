import { test, expect, vi } from "vitest";
import { render, fireEvent, screen } from "@testing-library/react";
import { Hero } from "./Hero";
import { signup } from "@/features/newsletter/api";
test("wraps backwards and opens the visible campaign", () => {
  const open = vi.fn();
  render(<Hero open={open} />);
  fireEvent.click(screen.getByLabelText("Previous campaign"));
  fireEvent.click(screen.getByText("Discover collection"));
  expect(open).toHaveBeenCalledWith(
    expect.objectContaining({ title: "Accessories" }),
  );
});
test("subscription rejects malformed addresses and trims whitespace", () => {
  expect(signup.safeParse({ email: "invalid" }).success).toBe(false);
  expect(signup.parse({ email: " user@example.org " })).toEqual({
    email: "user@example.org",
  });
});
