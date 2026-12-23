import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { cardClass, inputClass, labelClass, primaryButtonClass } from "@/components/shop/styles";
import { Wordmark } from "@/components/Wordmark";
import { fetchProfile } from "@/hooks/use-profile";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { homePathForRole } from "@/lib/account-role";

/** Where the link in the reset email leads; it signs the visitor in first. */
export default function ResetPasswordPage() {
  const { user, isReady } = useSession();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Barberly 重設密碼";
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    if (password !== confirm) {
      setError("兩次輸入的密碼不一樣");
      return;
    }
    setIsSaving(true);
    setError(null);
    const { error: saveError } = await supabase.auth.updateUser({ password });
    if (saveError) {
      setIsSaving(false);
      setError(saveError.message);
      return;
    }
    toast.success("密碼已更新");
    const role = await fetchProfile(user.id).then(
      (profile) => profile.role,
      () => null,
    );
    await navigate(homePathForRole(role), { replace: true });
  };

  return (
    <main className="mx-auto min-h-screen max-w-md space-y-8 px-5 py-10">
      <Wordmark />
      <section className={cardClass}>
        <h1 className="font-serif text-4xl font-medium">重設密碼</h1>
        {!isReady ? (
          <p className="mt-4">讀取中…</p>
        ) : !user ? (
          <p className="mt-4">
            連結無效或已過期。
            <Link to="/forgot-password" className="underline">
              重新寄一封
            </Link>
          </p>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <p className="break-words text-sm text-muted-foreground">帳號：{user.email}</p>
            {(
              [
                ["password", "新密碼（至少 6 個字元）", password, setPassword],
                ["confirm", "再輸入一次", confirm, setConfirm],
              ] as const
            ).map(([id, label, value, set]) => (
              <div key={id}>
                <label htmlFor={id} className={labelClass}>
                  {label}
                </label>
                <input
                  id={id}
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={value}
                  onChange={(e) => set(e.target.value)}
                  className={inputClass}
                />
              </div>
            ))}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <button type="submit" disabled={isSaving} className={primaryButtonClass}>
              {isSaving ? "儲存中…" : "更新密碼"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}
