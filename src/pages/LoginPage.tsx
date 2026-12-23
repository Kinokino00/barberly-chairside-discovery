import { ArrowRight, Check } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { Wordmark } from "@/components/Wordmark";
import heroCopper from "@/assets/hero-copper-bob.jpg";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { fetchProfile } from "@/hooks/use-profile";
import { homePathForRole, type AccountRole } from "@/lib/account-role";

export default function LoginPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = searchParams.get("mode") === "signup" ? "signup" : "signin";
  const navigate = useNavigate();
  const { user, isReady } = useSession();
  const [role, setRole] = useState<AccountRole>("customer");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const setMode = (nextMode: "signin" | "signup") => {
    setError(null);
    setNotice(null);
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        params.set("mode", nextMode);
        return params;
      },
      { replace: true },
    );
  };

  // /barbers forwards shops to /shop, so it is a safe target if the profile can't be read.
  const goHome = async (userId: string) => {
    const role = await fetchProfile(userId).then(
      (profile) => profile.role,
      () => null,
    );
    // Only ever return to a barber page of this site.
    const next = searchParams.get("next");
    const destination = next?.startsWith("/barbers/") ? next : homePathForRole(role);
    await navigate(destination, { replace: true });
  };

  useEffect(() => {
    document.title = "Sign in or join Barberly";
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setIsSubmitting(true);

    if (mode === "signup") {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { role },
          emailRedirectTo: window.location.origin,
        },
      });

      setIsSubmitting(false);

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (!data.session) {
        setNotice("Your account was created. Check your email to confirm it, then sign in.");
        return;
      }

      await goHome(data.session.user.id);
      return;
    }

    const { data, error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setIsSubmitting(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }

    await goHome(data.user.id);
  };

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="relative hidden min-h-screen overflow-hidden bg-secondary lg:block">
        <img
          src={heroCopper}
          alt="A beautifully cut copper bob"
          width={1104}
          height={1472}
          fetchPriority="high"
          className="absolute inset-0 size-full object-cover"
        />
        <div className="absolute inset-x-8 bottom-8 rounded-3xl border border-border/60 bg-card/95 p-7 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
            Your look, considered
          </p>
          <p className="mt-3 max-w-md font-serif text-4xl font-medium leading-tight tracking-[-0.035em]">
            Great hair starts with the right person.
          </p>
        </div>
      </aside>

      <main className="flex min-h-screen flex-col px-5 py-6 sm:px-10 lg:px-14 xl:px-20">
        <Wordmark />

        <div className="mx-auto flex w-full max-w-md flex-1 items-center py-12">
          {isReady && user ? (
            <section className="reveal w-full rounded-3xl border border-border bg-card p-8 text-center shadow-card">
              <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-foreground">
                <Check aria-hidden="true" className="size-5" />
              </span>
              <h1 className="mt-6 font-serif text-4xl font-medium tracking-[-0.035em]">
                You’re already in.
              </h1>
              <p className="mt-3 break-words text-sm leading-6 text-muted-foreground">
                Signed in as {user.email}
              </p>
              <Link
                to="/barbers"
                className="mt-7 inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring"
              >
                Continue to your space
                <ArrowRight aria-hidden="true" className="size-4" />
              </Link>
            </section>
          ) : (
            <section className="reveal w-full">
              <div
                className="grid grid-cols-2 rounded-full bg-secondary p-1"
                aria-label="Account action"
              >
                <button
                  type="button"
                  data-testid="signin-mode"
                  aria-pressed={mode === "signin"}
                  onClick={() => setMode("signin")}
                  className={`rounded-full px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                    mode === "signin"
                      ? "bg-card text-foreground shadow-card"
                      : "text-muted-foreground"
                  }`}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  data-testid="signup-mode"
                  aria-pressed={mode === "signup"}
                  onClick={() => setMode("signup")}
                  className={`rounded-full px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                    mode === "signup"
                      ? "bg-card text-foreground shadow-card"
                      : "text-muted-foreground"
                  }`}
                >
                  Create account
                </button>
              </div>

              <div className="mt-9">
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-muted-foreground">
                  {mode === "signup" ? "Join the community" : "Good to see you"}
                </p>
                <h1 className="mt-3 font-serif text-5xl font-medium tracking-[-0.045em]">
                  {mode === "signup" ? "Find your chair." : "Welcome back."}
                </h1>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">
                  {mode === "signup"
                    ? "Create one account to discover great barbers or share your own craft."
                    : "Your next good hair day is waiting."}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="mt-8 space-y-5">
                {mode === "signup" && (
                  <fieldset>
                    <legend className="mb-2.5 text-sm font-medium">I’m joining as a</legend>
                    <div className="grid grid-cols-2 gap-2 rounded-2xl border border-border bg-card p-1.5">
                      <button
                        type="button"
                        aria-pressed={role === "customer"}
                        onClick={() => setRole("customer")}
                        className={`rounded-xl px-4 py-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                          role === "customer"
                            ? "bg-primary text-primary-foreground"
                            : "text-foreground hover:bg-secondary"
                        }`}
                      >
                        <span className="block text-sm font-semibold">Customer</span>
                        <span
                          className={`mt-0.5 block text-xs ${role === "customer" ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                        >
                          I want to book
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={role === "shop"}
                        onClick={() => setRole("shop")}
                        className={`rounded-xl px-4 py-3 text-left transition-colors focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring ${
                          role === "shop"
                            ? "bg-primary text-primary-foreground"
                            : "text-foreground hover:bg-secondary"
                        }`}
                      >
                        <span className="block text-sm font-semibold">Barber</span>
                        <span
                          className={`mt-0.5 block text-xs ${role === "shop" ? "text-primary-foreground/70" : "text-muted-foreground"}`}
                        >
                          I offer services
                        </span>
                      </button>
                    </div>
                  </fieldset>
                )}

                <div>
                  <label htmlFor="email" className="mb-2 block text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="h-13 w-full rounded-2xl border border-input bg-card px-4 text-base text-foreground outline-hidden transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/10"
                  />
                </div>

                <div>
                  <label htmlFor="password" className="mb-2 block text-sm font-medium">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    minLength={6}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                    placeholder="At least 6 characters"
                    className="h-13 w-full rounded-2xl border border-input bg-card px-4 text-base text-foreground outline-hidden transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/10"
                  />
                </div>

                {mode === "signin" && (
                  <p className="text-right text-sm">
                    <Link to="/forgot-password" className="underline">
                      忘記密碼？ / Forgot password?
                    </Link>
                  </p>
                )}

                {error && (
                  <p
                    role="alert"
                    className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm leading-6 text-destructive"
                  >
                    {error}
                  </p>
                )}
                {notice && (
                  <p
                    role="status"
                    className="rounded-2xl bg-secondary px-4 py-3 text-sm leading-6 text-secondary-foreground"
                  >
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="inline-flex h-13 w-full items-center justify-center gap-2 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition-all hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-3 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? "One moment…" : mode === "signup" ? "Create account" : "Sign in"}
                  {!isSubmitting && <ArrowRight aria-hidden="true" className="size-4" />}
                </button>
              </form>

              <p className="mt-6 text-center text-xs leading-5 text-muted-foreground">
                By continuing, you agree to keep your account secure and treat the Barberly
                community with care.
              </p>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
