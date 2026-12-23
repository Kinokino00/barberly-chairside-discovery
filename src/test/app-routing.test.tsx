import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import App from "@/App";

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getUser: () => Promise.resolve({ data: { user: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

function renderAt(path: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("App routing", () => {
  it("shows the landing page at /", () => {
    renderAt("/");
    expect(screen.getByText("Confident Hair")).toBeInTheDocument();
  });

  it.each(["/login", "/bookings", "/admin/payouts", "/admin/messages", "/shop/support"])(
    "shows the sign-in form at %s when signed out",
    async (path) => {
      renderAt(path);
      expect(await screen.findByText("Welcome back.")).toBeInTheDocument();
    },
  );
});
