import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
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
import { authService, isAdminUser, useAuthStore } from "../auth";
import { AvatarPortrait } from "../auth/components/AvatarPortrait";
import type {
  AvatarDto,
  CosmeticItemDto,
  CosmeticSlot,
  PlayerCharacterDto,
} from "../auth/types";
import { isCustomAvatarModelUrl } from "../../engine/avatarRig";
import { AvatarModelSelector } from "./AvatarModelSelector";
import { CharacterPreview3D } from "./CharacterPreview3D";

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

const FALLBACK_COSMETICS: CosmeticItemDto[] = [
  {
    id: 1,
    code: "HAIR_SHORT_CLASSIC",
    name: "Classic Short",
    slot: "HAIR",
    assetKey: "hair:short:#2b211b",
  },
  {
    id: 2,
    code: "HAIR_QUIFF_BROWN",
    name: "Warm Quiff",
    slot: "HAIR",
    assetKey: "hair:quiff:#4b2e1e",
  },
  {
    id: 3,
    code: "HAIR_SPIKY_BLACK",
    name: "Street Spiky",
    slot: "HAIR",
    assetKey: "hair:spiky:#18181b",
  },
  {
    id: 4,
    code: "HAIR_LONG_DARK",
    name: "Long Flowing",
    slot: "HAIR",
    assetKey: "hair:long:#2e1f1b",
  },
  {
    id: 5,
    code: "HAIR_PONYTAIL_CHESTNUT",
    name: "Chestnut Ponytail",
    slot: "HAIR",
    assetKey: "hair:ponytail:#5b3524",
  },
  {
    id: 6,
    code: "HAIR_BOB_AUBURN",
    name: "Chic Bob Cut",
    slot: "HAIR",
    assetKey: "hair:bob:#7c3f23",
  },
  {
    id: 7,
    code: "TOP_TERRACOTTA",
    name: "Terracotta Jacket",
    slot: "TOP",
    assetKey: "top:jacket:#ef7141",
  },
  {
    id: 8,
    code: "TOP_ESPRESSO",
    name: "Espresso Shirt",
    slot: "TOP",
    assetKey: "top:shirt:#8b5a3c",
  },
  {
    id: 9,
    code: "TOP_COBALT_HOODIE",
    name: "Cobalt Hoodie",
    slot: "TOP",
    assetKey: "top:hoodie:#3b82f6",
  },
  {
    id: 10,
    code: "TOP_EMERALD_TEE",
    name: "Emerald Sport Tee",
    slot: "TOP",
    assetKey: "top:tee:#10b981",
  },
  {
    id: 11,
    code: "TOP_PLUM_CARDIGAN",
    name: "Plum Cardigan",
    slot: "TOP",
    assetKey: "top:cardigan:#9333ea",
  },
  {
    id: 12,
    code: "TOP_ROSE_BLOUSE",
    name: "Rose Pastel Blouse",
    slot: "TOP",
    assetKey: "top:blouse:#ec4899",
  },
  {
    id: 13,
    code: "BOTTOM_INDIGO_JEANS",
    name: "Indigo Jeans",
    slot: "BOTTOM",
    assetKey: "bottom:jeans:#26344a",
  },
  {
    id: 14,
    code: "BOTTOM_CHARCOAL",
    name: "Charcoal Trousers",
    slot: "BOTTOM",
    assetKey: "bottom:trousers:#27272a",
  },
  {
    id: 15,
    code: "BOTTOM_SLATE_JOGGER",
    name: "Slate Joggers",
    slot: "BOTTOM",
    assetKey: "bottom:jogger:#475569",
  },
  {
    id: 16,
    code: "BOTTOM_CREAM_CHINO",
    name: "Cream Chinos",
    slot: "BOTTOM",
    assetKey: "bottom:chino:#cbbba0",
  },
  {
    id: 17,
    code: "SHOES_WHITE_SNEAKER",
    name: "White Sneakers",
    slot: "SHOES",
    assetKey: "shoes:sneaker:#f1f5f9",
  },
  {
    id: 18,
    code: "SHOES_DARK_LOAFER",
    name: "Dark Loafers",
    slot: "SHOES",
    assetKey: "shoes:loafer:#1e293b",
  },
  {
    id: 19,
    code: "SHOES_TAN_BOOT",
    name: "Tan Leather Boots",
    slot: "SHOES",
    assetKey: "shoes:boot:#92400e",
  },
  {
    id: 20,
    code: "SHOES_ROSE_RUNNER",
    name: "Rose Runners",
    slot: "SHOES",
    assetKey: "shoes:runner:#f472b6",
  },
  {
    id: 21,
    code: "ACC_NONE",
    name: "None",
    slot: "ACCESSORY",
    assetKey: "acc:none:none",
  },
  {
    id: 22,
    code: "ACC_GLASSES",
    name: "Classic Glasses",
    slot: "ACCESSORY",
    assetKey: "acc:glasses:#1f2937",
  },
  {
    id: 23,
    code: "ACC_SUNGLASSES",
    name: "Sunglasses",
    slot: "ACCESSORY",
    assetKey: "acc:sunglasses:#0f172a",
  },
  {
    id: 24,
    code: "ACC_HEADBAND",
    name: "Style Headband",
    slot: "ACCESSORY",
    assetKey: "acc:headband:#f43f5e",
  },
];

function parseAssetColor(assetKey?: string): string {
  if (!assetKey) return "#64748b";
  const color = assetKey.split(":")[2] ?? "";
  return color.startsWith("#") ? color : "#64748b";
}

function defaultCodeForSlot(
  items: CosmeticItemDto[],
  slot: CosmeticSlot,
  gender: "MALE" | "FEMALE",
): string {
  const candidates = items.filter((c) => c.slot === slot);
  if (candidates.length === 0) return "";
  if (slot === "HAIR") {
    const pref = gender === "FEMALE" ? "HAIR_LONG_DARK" : "HAIR_SHORT_CLASSIC";
    return candidates.find((c) => c.code === pref)?.code ?? candidates[0].code;
  }
  if (slot === "TOP") {
    const pref = gender === "FEMALE" ? "TOP_ROSE_BLOUSE" : "TOP_TERRACOTTA";
    return candidates.find((c) => c.code === pref)?.code ?? candidates[0].code;
  }
  return candidates[0].code;
}

export function CharacterStudio({ onClose }: { onClose?: () => void } = {}) {
  const isModal = typeof onClose === "function";
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const avatars = useAuthStore((s) => s.avatars);
  const character = useAuthStore((s) => s.character);
  const storeCosmetics = useAuthStore((s) => s.cosmetics);
  const saveCharacter = useAuthStore((s) => s.saveCharacter);
  const enterWorld = useAuthStore((s) => s.enterWorld);
  const openAdminDashboard = useAuthStore((s) => s.openAdminDashboard);
  const logout = useAuthStore((s) => s.logout);
  const logoutStatus = useAuthStore((s) => s.logoutStatus);

  const [fetchedAvatars, setFetchedAvatars] = useState<AvatarDto[]>([]);
  const [fetchedCosmetics, setFetchedCosmetics] = useState<CosmeticItemDto[]>(
    [],
  );

  useEffect(() => {
    if (avatars.length > 0) return;
    let active = true;
    authService
      .getAvatars()
      .then((list) => {
        if (active && list.length > 0) setFetchedAvatars(list);
      })
      .catch(() => {
        // Ignore transient fetch errors while backend starts
      });
    return () => {
      active = false;
    };
  }, [avatars.length]);

  useEffect(() => {
    if (storeCosmetics.length > 0) return;
    let active = true;
    authService
      .getCosmetics()
      .then((list) => {
        if (active && list.length > 0) setFetchedCosmetics(list);
      })
      .catch(() => {
        // Fallback cosmetics remain available while backend restarts
      });
    return () => {
      active = false;
    };
  }, [storeCosmetics.length]);

  const availableAvatars = avatars.length > 0 ? avatars : fetchedAvatars;

  const cosmetics =
    storeCosmetics.length > 0
      ? storeCosmetics
      : fetchedCosmetics.length > 0
        ? fetchedCosmetics
        : FALLBACK_COSMETICS;

  const [selectedAvatarId, setSelectedAvatarId] = useState<number | null>(
    () =>
      character?.avatar?.id ??
      bootstrap?.profile.avatar?.id ??
      availableAvatars[0]?.id ??
      null,
  );

  useEffect(() => {
    if (selectedAvatarId == null && availableAvatars.length > 0) {
      setSelectedAvatarId(
        character?.avatar?.id ??
          bootstrap?.profile.avatar?.id ??
          availableAvatars[0].id,
      );
    }
  }, [
    selectedAvatarId,
    availableAvatars,
    character?.avatar?.id,
    bootstrap?.profile.avatar?.id,
  ]);

  const selectedAvatar = useMemo(
    () =>
      availableAvatars.find((av) => av.id === selectedAvatarId) ??
      character?.avatar ??
      bootstrap?.profile.avatar ??
      availableAvatars[0] ??
      null,
    [
      availableAvatars,
      selectedAvatarId,
      character?.avatar,
      bootstrap?.profile.avatar,
    ],
  );

  const isCustomAvatar = isCustomAvatarModelUrl(selectedAvatar?.modelUrl);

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
        initial[slot] = defaultCodeForSlot(cosmetics, slot, initGender);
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

  // Build live PlayerCharacterDto for the 3D turntable preview
  const previewCharacter = useMemo<PlayerCharacterDto>(() => {
    const equipment = SLOT_TABS.flatMap(({ slot }) => {
      const code = equipmentCodes[slot];
      const item = code ? cosmeticByCode.get(code) : undefined;
      return item ? [{ slot, item }] : [];
    });
    return {
      id: character?.id ?? null,
      displayName:
        displayName.trim() || bootstrap?.profile.characterName || "Player",
      modelKey,
      skinColor,
      eyeColor,
      avatar: selectedAvatar,
      equipment,
    };
  }, [
    character?.id,
    displayName,
    bootstrap?.profile.characterName,
    modelKey,
    skinColor,
    eyeColor,
    selectedAvatar,
    equipmentCodes,
    cosmeticByCode,
  ]);

  useEffect(() => {
    if (!isModal || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving && !entering) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isModal, onClose, saving, entering]);

  if (!bootstrap) return null;

  function handleSelectAvatar(avatar: AvatarDto) {
    setSelectedAvatarId(avatar.id);
    if (avatar.description?.toLowerCase().startsWith("female")) {
      setModelKey("FEMALE");
    } else if (avatar.description?.toLowerCase().startsWith("male")) {
      setModelKey("MALE");
    }
  }

  function handleSelectGender(next: "MALE" | "FEMALE") {
    setModelKey(next);
    setEquipmentCodes((prev) => ({
      ...prev,
      HAIR: defaultCodeForSlot(cosmetics, "HAIR", next) || prev.HAIR,
      TOP: defaultCodeForSlot(cosmetics, "TOP", next) || prev.TOP,
    }));
  }

  function buildPayload() {
    return {
      displayName:
        displayName.trim() || bootstrap?.profile.characterName || "Player",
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
      setError(
        err instanceof Error
          ? err.message
          : "Không thể lưu nhân vật. Hãy khởi động lại backend nếu vừa cập nhật code.",
      );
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
      if (isModal && onClose) {
        setEntering(false);
        onClose();
        return;
      }
      await enterWorld();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể lưu nhân vật. Hãy khởi động lại backend nếu vừa cập nhật code.",
      );
      setEntering(false);
    }
  }

  return (
    <main
      className={cn(
        "dark flex min-h-screen w-full items-center justify-center bg-background text-foreground",
        isModal &&
          "fixed inset-0 z-50 overflow-y-auto bg-background/95 backdrop-blur-md",
      )}
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-6 px-4 py-8 lg:grid-cols-12 lg:px-8">
        {/* Left: Live 3D Character Preview */}
        <section className="flex lg:col-span-5">
          <CharacterPreview3D
            character={previewCharacter}
            modelUrl={selectedAvatar?.modelUrl}
            avatarCode={selectedAvatar?.code}
            avatarLabel={selectedAvatar?.name.split("·")[0]?.trim()}
          />
        </section>

        {/* Right: Customization Controls */}
        <section className="flex flex-col gap-4 rounded-2xl border border-border bg-card/80 p-5 shadow-xl backdrop-blur-md lg:col-span-7 lg:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              {selectedAvatar && (
                <AvatarPortrait
                  code={selectedAvatar.code}
                  thumbnailUrl={selectedAvatar.thumbnailUrl}
                  alt={selectedAvatar.name}
                  size={44}
                />
              )}
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                  Thiết kế nhân vật 3D
                </h1>
                {selectedAvatar && (
                  <p className="text-xs text-muted-foreground">
                    {selectedAvatar.name}
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Badge variant="secondary" className="font-mono text-xs">
                Level {bootstrap.profile.englishLevel}
              </Badge>
              <Badge variant="outline" className="font-mono text-xs">
                {bootstrap.profile.totalXp} XP
              </Badge>
            </div>
          </div>

          {error && (
            <Alert variant="destructive" className="rounded-xl">
              <AlertCircle />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          {notice && (
            <Alert className="rounded-xl">
              <CheckCircle2 className="text-emerald-500" />
              <AlertDescription>{notice}</AlertDescription>
            </Alert>
          )}

          {/* 3D Character Catalog Selector (DB-driven) */}
          <AvatarModelSelector
            avatars={availableAvatars}
            selectedAvatarId={selectedAvatar?.id ?? selectedAvatarId}
            onSelect={handleSelectAvatar}
          />

          {/* Name & Gender */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div
              className={isCustomAvatar ? "sm:col-span-12" : "sm:col-span-7"}
            >
              <Label
                htmlFor="studio-character-name"
                className="text-xs font-medium text-muted-foreground"
              >
                Tên nhân vật
              </Label>
              <Input
                id="studio-character-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                minLength={2}
                maxLength={40}
                placeholder="Nhập tên nhân vật..."
                className="mt-1 h-10 rounded-xl"
              />
            </div>
            {!isCustomAvatar && (
              <div className="sm:col-span-5">
                <span className="text-xs font-medium text-muted-foreground">
                  Giới tính
                </span>
                <div
                  className="mt-1 grid grid-cols-2 rounded-xl border border-border bg-muted/40 p-1"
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
                        "h-8 cursor-pointer rounded-lg text-xs font-semibold transition-colors",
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
            )}
          </div>

          {isCustomAvatar ? (
            <div className="flex items-start gap-3.5 rounded-xl border border-primary/25 bg-primary/8 p-4">
              {selectedAvatar && (
                <AvatarPortrait
                  code={selectedAvatar.code}
                  thumbnailUrl={selectedAvatar.thumbnailUrl}
                  alt={selectedAvatar.name}
                  size={60}
                />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {selectedAvatar?.name}
                  </span>
                  <Badge variant="secondary" className="text-[11px]">
                    Nhân vật 3D hoàn chỉnh
                  </Badge>
                </div>
                {selectedAvatar?.description && (
                  <p className="text-xs leading-relaxed text-muted-foreground">
                    {selectedAvatar.description}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground/85">
                  Hỗ trợ đầy đủ chuyển động đi bộ, chạy và vẫy tay trong Maple
                  Street (nhấn phím V khi vào map để xem góc nhìn thứ 3).
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Skin & Eye Colors */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/50 p-3">
                  <span className="text-xs font-semibold text-foreground/90">
                    Màu da
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SKIN_SWATCHES.map((s) => {
                      const active =
                        skinColor.toLowerCase() === s.hex.toLowerCase();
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
                          {active && (
                            <Check className="size-3.5 text-zinc-900" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col gap-2 rounded-xl border border-border bg-background/50 p-3">
                  <span className="text-xs font-semibold text-foreground/90">
                    Màu mắt
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {EYE_SWATCHES.map((e) => {
                      const active =
                        eyeColor.toLowerCase() === e.hex.toLowerCase();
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

              {/* Cosmetic Slots */}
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
                  className="grid grid-cols-2 gap-2 sm:grid-cols-3"
                  role="radiogroup"
                  aria-label={`Choose ${activeSlot}`}
                >
                  {slotItems.map((item) => {
                    const selected = equipmentCodes[activeSlot] === item.code;
                    const swatch = parseAssetColor(item.assetKey);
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
                            : "border-border bg-background/60 hover:bg-muted/60",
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
            </>
          )}

          <Separator />

          <div className="flex flex-wrap items-center gap-2">
            {isModal && onClose && (
              <Button
                variant="outline"
                size="lg"
                disabled={entering || saving}
                onClick={onClose}
                className="h-11 cursor-pointer rounded-xl"
              >
                <ArrowLeft data-icon="inline-start" />
                Quay lại Map
              </Button>
            )}
            <Button
              size="lg"
              disabled={entering || saving}
              onClick={onEnterWorld}
              className="h-11 flex-1 cursor-pointer rounded-xl text-sm font-medium"
            >
              {entering ? (
                <>
                  <Loader2 data-icon="inline-start" className="animate-spin" />
                  {isModal ? "Đang lưu..." : "Đang vào Maple Street..."}
                </>
              ) : (
                <>
                  <Compass data-icon="inline-start" />
                  {isModal ? "Lưu & Quay lại Map" : "Lưu & Vào Map"}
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
            {!isModal && isAdminUser(bootstrap) && (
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
            {!isModal && (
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
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
