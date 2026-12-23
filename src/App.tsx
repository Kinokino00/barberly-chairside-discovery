import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect, useState } from "react";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { RequireAdmin } from "@/components/RequireAdmin";
import { RequireAuth } from "@/components/RequireAuth";
import { Toaster } from "@/components/ui/sonner";
import { SessionContext } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import AdminMessagesPage from "@/pages/admin/AdminMessagesPage";
import AdminPayoutsPage from "@/pages/admin/AdminPayoutsPage";
import BarberDetailPage from "@/pages/BarberDetailPage";
import BarbersPage from "@/pages/BarbersPage";
import BookingSuccessPage from "@/pages/BookingSuccessPage";
import BookingsPage from "@/pages/BookingsPage";
import ForgotPasswordPage from "@/pages/ForgotPasswordPage";
import LandingPage from "@/pages/LandingPage";
import LoginPage from "@/pages/LoginPage";
import NotFoundPage from "@/pages/NotFoundPage";
import ResetPasswordPage from "@/pages/ResetPasswordPage";
import ShopBookingsPage from "@/pages/shop/ShopBookingsPage";
import ShopEarningsPage from "@/pages/shop/ShopEarningsPage";
import ShopPage from "@/pages/shop/ShopPage";
import ShopReservationsPage from "@/pages/shop/ShopReservationsPage";
import ShopSupportPage from "@/pages/shop/ShopSupportPage";

export default function App() {
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const navigate = useNavigate();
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
      // A reset link may land on the home page if Supabase does not allow the reset address.
      if (event === "PASSWORD_RECOVERY") void navigate("/reset-password", { replace: true });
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
  }, [queryClient, navigate]);

  return (
    <SessionContext.Provider value={{ user, isReady }}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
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
          path="/shop/support"
          element={<RequireAuth>{(current) => <ShopSupportPage user={current} />}</RequireAuth>}
        />
        <Route
          path="/admin/messages"
          element={
            <RequireAdmin>
              <AdminMessagesPage />
            </RequireAdmin>
          }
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
