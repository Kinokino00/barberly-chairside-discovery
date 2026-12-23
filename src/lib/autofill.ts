import { supabase } from "@/integrations/supabase/client";

export type AutofillDraft = {
  intro: string;
  photo_captions: { photo_id: string; caption: string; refs: { id: string; name: string }[] }[];
  refs: { id: string; name: string; similarity: number }[];
};

/** Asks the server for a draft intro and captions. Nothing is saved until the shop applies it. */
export async function requestAutofill(
  barberId: string,
  photoIds: string[],
): Promise<AutofillDraft> {
  const { data } = await supabase.auth.getSession();
  const response = await fetch("/api/ai/autofill", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session?.access_token ?? ""}`,
    },
    body: JSON.stringify({ barber_id: barberId, photo_ids: photoIds }),
  });
  const body = (await response.json().catch(() => null)) as AutofillDraft | null;
  if (response.ok && body?.intro) return body;
  if (response.status === 401) throw new Error("請重新登入");
  if (response.status === 403) throw new Error("這不是你的理髮師");
  if (response.status === 400) throw new Error("請先勾選要讓 AI 撰寫的照片");
  throw new Error("AI 服務暫時無法使用，請稍後再試");
}
