import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createBrowserRouter, RouterProvider } from "react-router";
import { brand } from "@/app/config";
import { Home } from "@/features/home/Home";
import { ErrorState } from "@/components/ui";
import { checkOrder } from "./features/shop/orderSubmission";
import "@/styles.css";
document.documentElement.lang = brand.locale;
document.documentElement.dir = brand.direction;
const client = new QueryClient();
void checkOrder(client);
import { Layout } from "./app/Layout";
import { Listing, Wishlist } from "./features/shop/Listing";
import { Details } from "./features/shop/Products";
import { Bag } from "./features/shop/Bag";
import "./shop.css";
const router = createBrowserRouter([
  {
    path: "/",
    element: <Layout />,
    errorElement: <ErrorState />,
    children: [
      { index: true, element: <Home /> },
      { path: "shop", element: <Listing /> },
      { path: "search", element: <Listing /> },
      { path: "products/:id", element: <Details /> },
      { path: "wishlist", element: <Wishlist /> },
      {
        path: "bag",
        element: (
          <div className="narrow">
            <h1>Shopping bag</h1>
            <Bag />
          </div>
        ),
      },
      {
        path: "checkout",
        lazy: async () => ({
          Component: (await import("./features/shop/Checkout")).Checkout,
        }),
      },
      {
        path: "account",
        lazy: async () => ({
          Component: (await import("./features/account/Account")).Account,
        }),
      },
      {
        path: "*",
        lazy: async () => ({ Component: (await import("./app/Info")).Info }),
      },
    ],
  },
]);
import "@/services/ready";
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
);
