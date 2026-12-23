import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Route, Routes, useLocation } from "react-router-dom";

import { RequireAdmin } from "@/components/RequireAdmin";
import { RequireAuth } from "@/components/RequireAuth";
import { Toaster } from "@/components/ui/sonner";
import { SessionContext } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import AdminPayoutsPage from "@/pages/admin/AdminPayoutsPage";
import BarberDetailPage from "@/pages/BarberDetailPage";
import BarbersPage from "@/pages/BarbersPage";
import BookingSuccessPage from "@/pages/BookingSuccessPage";
import BookingsPage from "@/pages/BookingsPage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import ShopBookingsPage from "@/pages/shop/ShopBookingsPage";
import ShopEarningsPage from "@/pages/shop/ShopEarningsPage";
import ShopPage from "@/pages/shop/ShopPage";
import ShopReservationsPage from "@/pages/shop/ShopReservationsPage";

export default function App() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const [user, setUser] = useState<User | null>(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    let isMounted = true;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;

      if (isMounted) {
        setUser(session?.user ?? null);
        setIsReady(true);
      }
      if (event !== "SIGNED_OUT") {
        void queryClient.invalidateQueries();
      }
    });

    void supabase.auth.getUser().then(({ data }) => {
      if (!isMounted) return;
      setUser(data.user);
      setIsReady(true);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [queryClient]);

  return (
    <SessionContext.Provider value={{ user, isReady }}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/barbers" element={<BarbersPage />} />
        <Route path="/barbers/:id" element={<BarberDetailPage />} />
        <Route
          path="/bookings"
          element={<RequireAuth>{(current) => <BookingsPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/bookings/success"
          element={<RequireAuth>{(current) => <BookingSuccessPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/shop"
          element={<RequireAuth>{(current) => <ShopPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/shop/bookings"
          element={<RequireAuth>{(current) => <ShopBookingsPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/shop/reservations"
          element={
            <RequireAuth>{(current) => <ShopReservationsPage user={current} />}</RequireAuth>
          }
        />
        <Route
          path="/shop/earnings"
          element={<RequireAuth>{(current) => <ShopEarningsPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/admin/payouts"
          element={
            <RequireAdmin>
              <AdminPayoutsPage />
            </RequireAdmin>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <Toaster position="bottom-center" />
    </SessionContext.Provider>
  );
}
