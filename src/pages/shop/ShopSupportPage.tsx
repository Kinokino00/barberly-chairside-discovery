import { useQuery } from "@tanstack/react-query";
import type { User } from "@supabase/supabase-js";
import { useEffect } from "react";
import { Navigate } from "react-router-dom";

import { Conversation, fetchMessages } from "@/components/messages/Conversation";
import { ShopLayout } from "@/components/shop/ShopLayout";
import { cardClass } from "@/components/shop/styles";
import { useProfile } from "@/hooks/use-profile";
import { errMessage } from "@/lib/booking";

export default function ShopSupportPage({ user }: { user: User }) {
  const profile = useProfile(user.id);
  const messages = useQuery({
    queryKey: ["shop-messages", user.id],
    queryFn: fetchMessages,
    refetchInterval: 15_000,
  });

  useEffect(() => {
    document.title = "Barberly 聯繫管理員";
  }, []);

  if (profile.data && profile.data.role !== "shop") return <Navigate to="/shop" replace />;
  const error = profile.error ?? messages.error;

  return (
    <ShopLayout>
      <h1 className="font-serif text-5xl font-medium tracking-[-0.045em]">聯繫管理員</h1>
      {error && <p className="text-sm text-destructive">{errMessage(error)}</p>}
      {messages.data && (
        <section className={cardClass}>
          <p className="text-sm text-muted-foreground">
            撥款、帳號或其他問題都可以在這裡留言，管理員的回覆也會顯示在這裡。
          </p>
          <Conversation
            shopId={user.id}
            messages={messages.data}
            shopLabel="我"
            adminLabel="管理員"
          />
        </section>
      )}
    </ShopLayout>
  );
}
