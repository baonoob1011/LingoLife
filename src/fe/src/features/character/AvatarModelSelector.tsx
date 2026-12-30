import { Check, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { isCustomAvatarModelUrl } from "../../engine/avatarRig";
import { AvatarPortrait } from "../auth/components/AvatarPortrait";
import type { AvatarDto } from "../auth/types";

interface AvatarModelSelectorProps {
  avatars: AvatarDto[];

  selectedAvatarId: number | null;

  onSelect: (avatar: AvatarDto) => void;
}

export function AvatarModelSelector({
  avatars,
  selectedAvatarId,
  onSelect,
}: AvatarModelSelectorProps) {
  if (avatars.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-foreground/90">
          Chọn nhân vật 3D
        </span>
        <span className="text-[11px] text-muted-foreground">
          {avatars.length} mẫu có sẵn
        </span>
      </div>

      <div
        className="grid max-h-[168px] grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-4"
        role="radiogroup"
        aria-label="Chọn nhân vật 3D"
      >
        {avatars.map((avatar) => {
          const selected = avatar.id === selectedAvatarId;
          const isCustom = isCustomAvatarModelUrl(avatar.modelUrl);
          const shortName = avatar.name.split("·")[0]?.trim() || avatar.name;
          return (
            <button
              key={avatar.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(avatar)}
              className={cn(
                "relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                selected
                  ? "border-primary bg-primary/12 shadow-sm ring-1 ring-primary/30"
                  : "border-border bg-background/60 hover:bg-muted/60",
              )}
            >
              {selected && (
                <span className="absolute top-1.5 right-1.5 flex size-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check className="size-2.5" />
                </span>
              )}
              <AvatarPortrait
                code={avatar.code}
                thumbnailUrl={avatar.thumbnailUrl}
                alt={avatar.name}
                size={48}
              />
              <span className="line-clamp-1 text-xs font-semibold text-foreground">
                {shortName}
              </span>
              {isCustom ? (
                <Badge
                  variant="secondary"
                  className="h-4 gap-0.5 px-1.5 text-[10px] font-medium"
                >
                  <Sparkles className="size-2.5" />
                  3D
                </Badge>
              ) : (
                <span className="text-[10px] text-muted-foreground">
                  Tùy biến
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
