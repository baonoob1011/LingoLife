import { useState } from "react";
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
import { AVATAR_SWATCH } from "../config/showcaseData";

export function CharacterSetupView() {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const avatars = useAuthStore((s) => s.avatars);
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const enterWorld = useAuthStore((s) => s.enterWorld);
  const openAdminDashboard = useAuthStore((s) => s.openAdminDashboard);
  const logout = useAuthStore((s) => s.logout);
  const logoutStatus = useAuthStore((s) => s.logoutStatus);
  const logoutError = useAuthStore((s) => s.logoutError);

  const [characterName, setCharacterName] = useState(
    bootstrap?.profile.characterName ?? "",
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState<number | undefined>(
    bootstrap?.profile.avatar?.id ?? avatars[0]?.id,
  );
  const [saving, setSaving] = useState(false);
  const [entering, setEntering] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  if (!bootstrap) return null;

  async function onSave() {
    if (saving) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      await updateProfile({
        characterName: characterName.trim() || undefined,
        avatarId: selectedAvatarId,
      });
      setNotice("Character appearance saved.");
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
      const trimmed = characterName.trim();
      const changed =
        (trimmed && trimmed !== bootstrap?.profile.characterName) ||
        (selectedAvatarId &&
          selectedAvatarId !== bootstrap?.profile.avatar?.id);
      if (changed) {
        await updateProfile({
          characterName: trimmed || undefined,
          avatarId: selectedAvatarId,
        });
      }
      await enterWorld();
    } catch (err) {
      setError(formatAuthError(err));
      setEntering(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-[1.65rem] leading-tight font-semibold tracking-[-0.025em] text-foreground">
            Ready for Maple Street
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
          Signed in as{" "}
          <strong className="text-foreground">{bootstrap.email}</strong> · Last
          checkpoint:{" "}
          <code className="font-mono text-foreground">
            {bootstrap.checkpoint.sceneCode}
          </code>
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

      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Label
            htmlFor="character-name"
            className="text-[13px] font-medium text-foreground/90"
          >
            Character name
          </Label>
          <Input
            id="character-name"
            type="text"
            value={characterName}
            onChange={(e) => setCharacterName(e.target.value)}
            minLength={2}
            maxLength={40}
            className={AUTH_INPUT_CLASS}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label className="text-[13px] font-medium text-foreground/90">
            Choose your 3D avatar
          </Label>
          <div
            className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Avatar"
          >
            {avatars.map((avatar) => {
              const selected = avatar.id === selectedAvatarId;
              const swatch = AVATAR_SWATCH[avatar.code] ?? "#8B5CF6";
              return (
                <button
                  key={avatar.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setSelectedAvatarId(avatar.id)}
                  className={cn(
                    "relative flex cursor-pointer flex-col gap-1.5 rounded-xl border p-3 text-left transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    selected
                      ? "border-primary bg-primary/10 shadow-2xs"
                      : "border-border bg-card hover:bg-muted/60",
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="size-7 rounded-lg"
                      style={{ backgroundColor: swatch }}
                      aria-hidden="true"
                    />
                    {selected && (
                      <span className="flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground">
                        <Check className="size-3" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-foreground">
                    {avatar.name}
                  </span>
                  {avatar.description && (
                    <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                      {avatar.description}
                    </span>
                  )}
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
                Entering World...
              </>
            ) : (
              <>
                <Compass data-icon="inline-start" />
                Enter World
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
            {saving ? "Saving..." : "Save"}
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
              Admin Portal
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
    </div>
  );
}
