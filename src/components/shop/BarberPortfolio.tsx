import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { requestAutofill, type AutofillDraft } from "@/lib/autofill";
import { BarberPhotos, useBarberPhotos } from "./BarberPhotos";
import { inputClass, labelClass, primaryButtonClass, secondaryButtonClass } from "./styles";

/** A barber's photos plus the「AI 自動填寫」button and draft dialog, sharing one AI selection. */
export function BarberPortfolio({ shopId, barberId }: { shopId: string; barberId: string }) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [draft, setDraft] = useState<AutofillDraft | null>(null);
  const [isWriting, setIsWriting] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const { data: photos = [] } = useBarberPhotos(barberId);
  const chosen = photos.filter((p) => selected.has(p.id)).map((p) => p.id);

  const write = async () => {
    setIsWriting(true);
    try {
      setDraft(await requestAutofill(barberId, chosen));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "AI 服務暫時無法使用，請稍後再試");
    }
    setIsWriting(false);
  };

  const setCaption = (photoId: string, caption: string) =>
    setDraft(
      (current) =>
        current && {
          ...current,
          photo_captions: current.photo_captions.map((c) =>
            c.photo_id === photoId ? { ...c, caption } : c,
          ),
        },
    );

  // Saved with the shop's own session, so row level security decides what may change.
  const apply = async () => {
    if (!draft) return;
    setIsApplying(true);
    const results = await Promise.all([
      supabase
        .from("barbers")
        .update({ intro: draft.intro.trim() || null })
        .eq("id", barberId),
      ...draft.photo_captions
        .filter((c) => c.caption.trim())
        .map((c) =>
          supabase.from("barber_photos").update({ caption: c.caption.trim() }).eq("id", c.photo_id),
        ),
    ]);
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["barbers", shopId] }),
      queryClient.invalidateQueries({ queryKey: ["photos", barberId] }),
    ]);
    setIsApplying(false);
    const failed = results.find((r) => r.error)?.error;
    if (failed) {
      toast.error(failed.message);
      return;
    }
    setDraft(null);
    toast.success("已套用");
  };

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={write}
          disabled={chosen.length === 0 || isWriting}
          className={primaryButtonClass}
        >
          {isWriting ? "AI 撰寫中…" : "AI 自動填寫"}
        </button>
        <span className="text-sm text-muted-foreground">
          {photos.length === 0
            ? "先上傳作品照，AI 才能幫你寫"
            : chosen.length === 0
              ? "勾選照片的 AI，再按『AI 自動填寫』"
              : `AI 會為勾選的 ${chosen.length} 張照片撰寫說明`}
        </span>
      </div>
      <BarberPhotos barberId={barberId} selected={selected} onSelectedChange={setSelected} />

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>AI 草稿 / Draft</DialogTitle>
            <DialogDescription>修改後按「套用」才會存檔。</DialogDescription>
          </DialogHeader>
          {draft && (
            <>
              <label className="block">
                <span className={labelClass}>自我介紹 / Intro</span>
                <textarea
                  rows={5}
                  value={draft.intro}
                  onChange={(e) => setDraft({ ...draft, intro: e.target.value })}
                  className={inputClass}
                />
              </label>
              <ul className="space-y-3">
                {draft.photo_captions.map((item) => {
                  const photo = photos.find((p) => p.id === item.photo_id);
                  return (
                    <li key={item.photo_id} className="flex gap-3">
                      {photo && (
                        <img
                          src={
                            supabase.storage.from("barber-photos").getPublicUrl(photo.storage_path)
                              .data.publicUrl
                          }
                          alt="作品照"
                          className="size-20 shrink-0 rounded-xl object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <input
                          aria-label="照片說明 / Caption"
                          value={item.caption}
                          onChange={(e) => setCaption(item.photo_id, e.target.value)}
                          className={`${inputClass} !text-sm`}
                        />
                        {item.refs.length > 0 && (
                          <p className="mt-1 flex flex-wrap items-center gap-1 text-xs">
                            參考：
                            {item.refs.map((ref) => (
                              <Badge key={ref.id} variant="secondary">
                                {ref.name}
                              </Badge>
                            ))}
                          </p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs text-muted-foreground">
                AI 參考了這些髮型範本：{draft.refs.map((r) => r.name).join("、")}
              </p>
            </>
          )}
          <DialogFooter>
            <button type="button" onClick={() => setDraft(null)} className={secondaryButtonClass}>
              取消
            </button>
            <button
              type="button"
              onClick={apply}
              disabled={isApplying}
              className={primaryButtonClass}
            >
              {isApplying ? "套用中…" : "套用"}
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
