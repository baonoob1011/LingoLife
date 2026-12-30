import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Compass,
  Loader2,
  LogOut,
  Shield,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { isAdminUser, useAuthStore } from "../authStore";
import {
  AUTH_INPUT_CLASS,
  formatAuthError,
} from "../components/AuthFormControls";
import { AvatarPortrait } from "../components/AvatarPortrait";
import type { CosmeticItemDto, CosmeticSlot } from "../types";

const SKIN_SWATCHES = [
  { label: "Fair", hex: "#FDE2CC" },
  { label: "Light", hex: "#F5C9A8" },
  { label: "Warm", hex: "#E0AC69" },
  { label: "Tan", hex: "#C68642" },
  { label: "Brown", hex: "#8D5524" },
  { label: "Deep", hex: "#5C3824" },
];

const EYE_SWATCHES = [
  { label: "Espresso", hex: "#2B211B" },
  { label: "Hazel", hex: "#634E34" },
  { label: "Ocean", hex: "#2563EB" },
  { label: "Emerald", hex: "#059669" },
  { label: "Violet", hex: "#7C3AED" },
  { label: "Slate", hex: "#475569" },
];

const SLOT_TABS: Array<{ slot: CosmeticSlot; label: string }> = [
  { slot: "HAIR", label: "Tóc" },
  { slot: "TOP", label: "Áo" },
  { slot: "BOTTOM", label: "Quần" },
  { slot: "SHOES", label: "Giày" },
  { slot: "ACCESSORY", label: "Phụ kiện" },
];

function parseAssetKey(assetKey?: string): { style: string; color: string } {
  if (!assetKey) return { style: "", color: "#8B5CF6" };
  const parts = assetKey.split(":");
  return { style: parts[1] ?? "", color: parts[2] ?? "#8B5CF6" };
}

function defaultCodeForSlot(
  cosmetics: CosmeticItemDto[],
  slot: CosmeticSlot,
  gender: "MALE" | "FEMALE",
): string {
  const items = cosmetics.filter((c) => c.slot === slot);
  if (items.length === 0) return "";
  if (slot === "HAIR") {
    const preferred =
      gender === "FEMALE" ? "HAIR_LONG_DARK" : "HAIR_SHORT_CLASSIC";
    return items.find((c) => c.code === preferred)?.code ?? items[0].code;
  }
  if (slot === "TOP") {
    const preferred =
      gender === "FEMALE" ? "TOP_ROSE_BLOUSE" : "TOP_TERRACOTTA";
    return items.find((c) => c.code === preferred)?.code ?? items[0].code;
  }
  return items[0].code;
}

export function CharacterSetupView() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const avatars = useAuthStore((s) => s.avatars);
  const character = useAuthStore((s) => s.character);
  const cosmetics = useAuthStore((s) => s.cosmetics);
  const saveCharacter = useAuthStore((s) => s.saveCharacter);
  const enterWorld = useAuthStore((s) => s.enterWorld);
  const openAdminDashboard = useAuthStore((s) => s.openAdminDashboard);
  const logout = useAuthStore((s) => s.logout);
  const logoutStatus = useAuthStore((s) => s.logoutStatus);
  const logoutError = useAuthStore((s) => s.logoutError);

  const [selectedAvatarId, setSelectedAvatarId] = useState<number | null>(
    () =>
      character?.avatar?.id ??
      bootstrap?.profile.avatar?.id ??
      avatars[0]?.id ??
      null,
  );
  const selectedAvatar =
    avatars.find((av) => av.id === selectedAvatarId) ??
    character?.avatar ??
    bootstrap?.profile.avatar ??
    avatars[0] ??
    null;

  const [displayName, setDisplayName] = useState(
    character?.displayName || bootstrap?.profile.characterName || "",
  );
  const [modelKey, setModelKey] = useState<"MALE" | "FEMALE">(
    character?.modelKey === "FEMALE" ||
      selectedAvatar?.description?.toLowerCase().startsWith("female")
      ? "FEMALE"
      : "MALE",
  );
  const [skinColor, setSkinColor] = useState(character?.skinColor || "#E0AC69");
  const [eyeColor, setEyeColor] = useState(character?.eyeColor || "#634E34");
  const [activeSlot, setActiveSlot] = useState<CosmeticSlot>("HAIR");
  const [equipmentCodes, setEquipmentCodes] = useState<
    Partial<Record<CosmeticSlot, string>>
  >(() => {
    const initial: Partial<Record<CosmeticSlot, string>> = {};
    for (const eq of character?.equipment ?? []) {
      initial[eq.slot] = eq.item.code;
    }
    const initGender: "MALE" | "FEMALE" =
      character?.modelKey === "FEMALE" ? "FEMALE" : "MALE";
    for (const { slot } of SLOT_TABS) {
      if (!initial[slot]) {
        const def = defaultCodeForSlot(cosmetics, slot, initGender);
        if (def) initial[slot] = def;
      }
    }
    return initial;
  });

  const [saving, setSaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const cosmeticByCode = useMemo(() => {
    const map = new Map<string, CosmeticItemDto>();
    for (const item of cosmetics) map.set(item.code, item);
    return map;
  }, [cosmetics]);

  const slotItems = useMemo(
    () => cosmetics.filter((c) => c.slot === activeSlot),
    [cosmetics, activeSlot],
  );

  if (!bootstrap) return null;

  const hairParsed = parseAssetKey(
    cosmeticByCode.get(equipmentCodes.HAIR ?? "")?.assetKey,
  );
  const topParsed = parseAssetKey(
    cosmeticByCode.get(equipmentCodes.TOP ?? "")?.assetKey,
  );
  const accParsed = parseAssetKey(
    cosmeticByCode.get(equipmentCodes.ACCESSORY ?? "")?.assetKey,
  );

  function handleSelectGender(next: "MALE" | "FEMALE") {
    setModelKey(next);
    // Pick a fitting default hairstyle & top for the chosen gender
    setEquipmentCodes((prev) => ({
      ...prev,
      HAIR: defaultCodeForSlot(cosmetics, "HAIR", next) || prev.HAIR,
      TOP: defaultCodeForSlot(cosmetics, "TOP", next) || prev.TOP,
    }));
  }

  function buildPayload() {
    const trimmed =
      displayName.trim() || bootstrap?.profile.characterName || "Player";
    return {
      displayName: trimmed,
      modelKey,
      skinColor,
      eyeColor,
      equipmentCodes,
      avatarId: selectedAvatar?.id ?? selectedAvatarId,
    };
  }

  async function onSave() {
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await saveCharacter(buildPayload());
      setNotice(
        "Đã lưu nhân vật xuống database! Lần sau mở trang sẽ vào thẳng map.",
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSaving(false);
    }
  }

  async function onEnterWorld() {
    if (entering) return;
    setError("");
    setEntering(true);
    try {
      await saveCharacter(buildPayload());
      await enterWorld();
    } catch (err) {
      setError(formatAuthError(err));
      setEntering(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[1.55rem] leading-tight font-semibold tracking-[-0.025em] text-foreground">
            Thiết kế nhân vật
          </h1>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="secondary" className="font-mono text-xs">
              Level {bootstrap.profile.englishLevel}
            </Badge>
            <Badge variant="outline" className="font-mono text-xs">
              {bootstrap.profile.totalXp} XP
            </Badge>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Chọn giới tính, khuôn mặt, màu da, kiểu tóc &amp; trang phục — lưu
          xuống database để lần sau mở trang là vào thẳng{" "}
          <code className="font-mono text-foreground">
            {bootstrap.checkpoint.sceneCode}
          </code>
          .
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {logoutError && (
        <Alert variant="destructive" className="rounded-xl">
          <AlertCircle />
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>{logoutError}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={logoutStatus === "pending"}
              onClick={() => void logout()}
            >
              Retry sign out
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert className="rounded-xl">
          <CheckCircle2 className="text-emerald-500" />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}

      {avatars.length > 0 && (
        <div
          className="grid grid-cols-4 gap-2"
          role="radiogroup"
          aria-label="Chọn nhân vật 3D"
        >
          {avatars.map((av) => {
            const active = av.id === (selectedAvatar?.id ?? selectedAvatarId);
            const label = av.name.split("·")[0]?.trim() || av.name;
            return (
              <button
                key={av.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setSelectedAvatarId(av.id);
                  if (av.description?.toLowerCase().startsWith("female")) {
                    setModelKey("FEMALE");
                  } else if (av.description?.toLowerCase().startsWith("male")) {
                    setModelKey("MALE");
                  }
                }}
                className={cn(
                  "flex cursor-pointer flex-col items-center gap-1 rounded-xl border p-2 text-center transition-colors",
                  active
                    ? "border-primary bg-primary/10"
                    : "border-border bg-card/60 hover:bg-muted/60",
                )}
              >
                <AvatarPortrait
                  code={av.code}
                  thumbnailUrl={av.thumbnailUrl}
                  alt={av.name}
                  size={40}
                />
                <span className="line-clamp-1 text-[11px] font-medium text-foreground">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Live Preview + Gender Selector */}
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-primary/30 bg-primary/5 p-3.5">
        <AvatarPortrait
          code={selectedAvatar?.code}
          thumbnailUrl={selectedAvatar?.thumbnailUrl}
          alt={selectedAvatar?.name}
          gender={modelKey === "FEMALE" ? "female" : "male"}
          hairStyle={
            hairParsed.style || (modelKey === "FEMALE" ? "long" : "short")
          }
          hairColor={
            hairParsed.color.startsWith("#") ? hairParsed.color : "#2b211b"
          }
          skinColor={skinColor}
          eyeColor={eyeColor}
          shirtColor={
            topParsed.color.startsWith("#") ? topParsed.color : "#ef7141"
          }
          accessoryStyle={accParsed.style}
          accessoryColor={
            accParsed.color.startsWith("#") ? accParsed.color : "#f43f5e"
          }
          size={76}
          className="shrink-0"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <div>
            <Label
              htmlFor="character-name"
              className="text-xs font-medium text-muted-foreground"
            >
              Tên nhân vật
            </Label>
            <Input
              id="character-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              minLength={2}
              maxLength={40}
              placeholder="Nhập tên nhân vật..."
              className={cn(AUTH_INPUT_CLASS, "mt-1 h-9")}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">
              Giới tính:
            </span>
            <div
              className="inline-flex rounded-lg border border-border bg-muted/40 p-0.5"
              role="radiogroup"
              aria-label="Character gender"
            >
              {(
                [
                  { id: "MALE", label: "Nam" },
                  { id: "FEMALE", label: "Nữ" },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  role="radio"
                  aria-checked={modelKey === g.id}
                  onClick={() => handleSelectGender(g.id)}
                  className={cn(
                    "cursor-pointer rounded-md px-3 py-1 text-xs font-semibold transition-colors",
                    modelKey === g.id
                      ? "bg-primary text-primary-foreground shadow-2xs"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {g.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Face customization: Skin color + Eye color */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/60 p-3">
          <span className="text-xs font-semibold text-foreground/90">
            Màu da
          </span>
          <div className="flex flex-wrap gap-2">
            {SKIN_SWATCHES.map((s) => {
              const active = skinColor.toLowerCase() === s.hex.toLowerCase();
              return (
                <button
                  key={s.hex}
                  type="button"
                  title={s.label}
                  aria-label={`Skin ${s.label}`}
                  onClick={() => setSkinColor(s.hex)}
                  className={cn(
                    "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-105",
                    active
                      ? "border-primary ring-2 ring-primary/40"
                      : "border-border",
                  )}
                  style={{ backgroundColor: s.hex }}
                >
                  {active && <Check className="size-3.5 text-zinc-900" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-card/60 p-3">
          <span className="text-xs font-semibold text-foreground/90">
            Màu mắt
          </span>
          <div className="flex flex-wrap gap-2">
            {EYE_SWATCHES.map((e) => {
              const active = eyeColor.toLowerCase() === e.hex.toLowerCase();
              return (
                <button
                  key={e.hex}
                  type="button"
                  title={e.label}
                  aria-label={`Eyes ${e.label}`}
                  onClick={() => setEyeColor(e.hex)}
                  className={cn(
                    "flex size-7 cursor-pointer items-center justify-center rounded-full border-2 transition-transform hover:scale-105",
                    active
                      ? "border-primary ring-2 ring-primary/40"
                      : "border-border",
                  )}
                  style={{ backgroundColor: e.hex }}
                >
                  {active && <Check className="size-3.5 text-white" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cosmetic Slots: HAIR, TOP, BOTTOM, SHOES, ACCESSORY */}
      <div className="flex flex-col gap-2.5">
        <div
          className="flex flex-wrap gap-1 rounded-xl border border-border bg-muted/40 p-1"
          role="tablist"
          aria-label="Customization category"
        >
          {SLOT_TABS.map((t) => (
            <button
              key={t.slot}
              type="button"
              role="tab"
              aria-selected={activeSlot === t.slot}
              onClick={() => setActiveSlot(t.slot)}
              className={cn(
                "flex-1 cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
                activeSlot === t.slot
                  ? "bg-primary text-primary-foreground shadow-2xs"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div
          className="grid max-h-[168px] grid-cols-2 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3"
          role="radiogroup"
          aria-label={`Choose ${activeSlot}`}
        >
          {slotItems.map((item) => {
            const selected = equipmentCodes[activeSlot] === item.code;
            const parsed = parseAssetKey(item.assetKey);
            const swatch = parsed.color.startsWith("#")
              ? parsed.color
              : "#64748b";
            return (
              <button
                key={item.code}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() =>
                  setEquipmentCodes((prev) => ({
                    ...prev,
                    [activeSlot]: item.code,
                  }))
                }
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  selected
                    ? "border-primary bg-primary/10 shadow-2xs"
                    : "border-border bg-card hover:bg-muted/60",
                )}
              >
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full border border-white/20"
                  style={{ backgroundColor: swatch }}
                  aria-hidden="true"
                >
                  {selected && <Check className="size-3 text-white" />}
                </span>
                <span className="line-clamp-2 text-xs font-medium text-foreground">
                  {item.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <Separator />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="lg"
          disabled={entering || saving}
          onClick={onEnterWorld}
          className="auth-primary-cta h-11 flex-1 cursor-pointer rounded-xl text-sm font-medium"
        >
          {entering ? (
            <>
              <Loader2 data-icon="inline-start" className="animate-spin" />
              Đang vào Maple Street...
            </>
          ) : (
            <>
              <Compass data-icon="inline-start" />
              Lưu &amp; Vào Map
            </>
          )}
        </Button>
        <Button
          variant="outline"
          size="lg"
          disabled={saving || entering}
          onClick={onSave}
          className="h-11 cursor-pointer rounded-xl"
        >
          {saving ? "Đang lưu..." : "Lưu"}
        </Button>
        {isAdminUser(bootstrap) && (
          <Button
            variant="secondary"
            size="lg"
            disabled={entering}
            onClick={openAdminDashboard}
            className="h-11 cursor-pointer rounded-xl"
          >
            <Shield data-icon="inline-start" />
            Admin
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          disabled={entering || logoutStatus === "pending"}
          aria-label="Sign out"
          title="Sign out"
          onClick={() => void logout()}
          className="size-11 cursor-pointer rounded-xl"
        >
          <LogOut />
        </Button>
      </div>
    </div>
  );
}
