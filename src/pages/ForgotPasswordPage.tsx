import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";

import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/shop/styles";
import { Wordmark } from "@/components/Wordmark";
import { supabase } from "@/integrations/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Barberly 忘記密碼";
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setIsSending(true);
    setError(null);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setIsSending(false);
    if (sendError) setError(sendError.message);
    else setSent(true);
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-8 px-5 py-10">
      <Wordmark />
      <section className={cardClass}>
        <h1 className="font-serif text-4xl font-medium">忘記密碼</h1>
        {sent ? (
          // The same answer whether or not the address has an account.
          <p role="status" className="mt-4">
            如果這個 Email 有帳號，重設密碼的信已經寄出，請到信箱點連結。
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="email" className={labelClass}>
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <button type="submit" disabled={isSending} className={primaryButtonClass}>
              {isSending ? "寄送中…" : "寄重設密碼信"}
            </button>
          </form>
        )}
        <Link to="/login" className="mt-5 inline-block text-sm underline">
          回到登入
        </Link>
      </section>
    </main>
  );
}
