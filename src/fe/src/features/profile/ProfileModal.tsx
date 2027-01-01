import { useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../infrastructure/apiClient";
import { useAuthStore, type PlayerProfileDto } from "../auth";
import { AvatarPortrait } from "../auth/components/AvatarPortrait";
import "./profile.css";

const ENGLISH_LEVELS: PlayerProfileDto["englishLevel"][] = [
  "A1",
  "A2",
  "B1",
  "B2",
  "C1",
  "C2",
];

function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.errors.length > 0) {
      return err.errors.map((e) => `${e.field}: ${e.message}`).join(" • ");
    }
    return err.message;
  }
  return err instanceof Error ? err.message : "Failed to update profile.";
}

export function ProfileModal({
  open,
  onClose,
  onCustomizeCharacter,
}: {
  open: boolean;
  onClose: () => void;
  onCustomizeCharacter?: () => void;
}) {
  const bootstrap = useAuthStore((s) => s.bootstrap);
  const character = useAuthStore((s) => s.character);
  const updateProfile = useAuthStore((s) => s.updateProfile);

  const [characterName, setCharacterName] = useState(
    bootstrap?.profile.characterName ?? "",
  );
  const [englishLevel, setEnglishLevel] = useState<
    PlayerProfileDto["englishLevel"]
  >(bootstrap?.profile.englishLevel ?? "A1");
  const [preferredLanguage, setPreferredLanguage] = useState(
    bootstrap?.profile.preferredLanguage ?? "en-US",
  );
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && bootstrap) {
      setCharacterName(bootstrap.profile.characterName);
      setEnglishLevel(bootstrap.profile.englishLevel);
      setPreferredLanguage(bootstrap.profile.preferredLanguage);
      setNotice("");
      setError("");
    }
  }, [open, bootstrap]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open || !bootstrap) return null;

  const hairKey = character?.equipment?.find((e) => e.slot === "HAIR")?.item
    ?.assetKey;
  const topKey = character?.equipment?.find((e) => e.slot === "TOP")?.item
    ?.assetKey;
  const accKey = character?.equipment?.find((e) => e.slot === "ACCESSORY")?.item
    ?.assetKey;
  const parsePart = (key?: string) => {
    if (!key) return { style: undefined, color: undefined };
    const [, style, color] = key.split(":");
    return {
      style,
      color: color && color.startsWith("#") ? color : undefined,
    };
  };
  const hair = parsePart(hairKey);
  const top = parsePart(topKey);
  const acc = parsePart(accKey);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setNotice("");
    setError("");
    try {
      await updateProfile({
        characterName: characterName.trim(),
        englishLevel,
        preferredLanguage,
      });
      setNotice("Profile updated.");
    } catch (err) {
      setError(formatError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="profile-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="User Profile"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="profile-dialog">
        <div className="profile-header">
          <div className="profile-identity">
            <AvatarPortrait
              code={bootstrap.profile.avatar?.code}
              thumbnailUrl={bootstrap.profile.avatar?.thumbnailUrl}
              alt={bootstrap.profile.avatar?.name}
              gender={character?.modelKey === "FEMALE" ? "female" : "male"}
              hairStyle={hair.style}
              hairColor={hair.color}
              skinColor={character?.skinColor}
              eyeColor={character?.eyeColor}
              shirtColor={top.color}
              accessoryStyle={acc.style}
              accessoryColor={acc.color}
              size={56}
            />
            <div>
              <h2 className="profile-name">
                {bootstrap.profile.characterName}
              </h2>
              <p className="profile-email">
                {bootstrap.displayName} · {bootstrap.email}
              </p>
              <div className="profile-roles">
                {bootstrap.roles.map((role) => (
                  <span key={role} className="profile-role-pill">
                    {role}
                  </span>
                ))}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="profile-close-btn"
            aria-label="Close profile"
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="profile-stats">
          <div className="profile-stat">
            <span className="profile-stat-label">English Level</span>
            <span className="profile-stat-value">
              {bootstrap.profile.englishLevel}
            </span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-label">Total XP</span>
            <span className="profile-stat-value">
              {bootstrap.profile.totalXp} XP
            </span>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-label">Avatar</span>
            <span className="profile-stat-value">
              {bootstrap.profile.avatar?.name ?? "Default"}
            </span>
          </div>
        </div>

        <div className="profile-meta-row">
          <span>
            <strong>Current scene:</strong> {bootstrap.checkpoint.sceneCode}
          </span>
          <span>
            <strong>User ID:</strong> #{bootstrap.userId}
          </span>
        </div>

        <form className="profile-form" onSubmit={onSubmit}>
          <label className="profile-field">
            Character Name
            <input
              type="text"
              className="profile-input"
              value={characterName}
              onChange={(e) => setCharacterName(e.target.value)}
              minLength={2}
              maxLength={40}
              required
            />
          </label>

          <div className="profile-grid-2">
            <label className="profile-field">
              English Level (CEFR)
              <select
                className="profile-select"
                value={englishLevel}
                onChange={(e) =>
                  setEnglishLevel(
                    e.target.value as PlayerProfileDto["englishLevel"],
                  )
                }
              >
                {ENGLISH_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </label>

            <label className="profile-field">
              Preferred Language
              <select
                className="profile-select"
                value={preferredLanguage}
                onChange={(e) => setPreferredLanguage(e.target.value)}
              >
                <option value="en-US">English (US)</option>
                <option value="vi-VN">Tiếng Việt</option>
                <option value="ja-JP">日本語</option>
                <option value="zh-CN">简体中文</option>
              </select>
            </label>
          </div>

          {notice && (
            <div className="profile-status" role="status">
              {notice}
            </div>
          )}
          {error && (
            <div className="profile-error" role="alert">
              {error}
            </div>
          )}

          <div className="profile-actions">
            {onCustomizeCharacter && (
              <button
                type="button"
                className="profile-btn profile-btn--secondary"
                style={{ marginRight: "auto" }}
                onClick={() => {
                  onClose();
                  onCustomizeCharacter();
                }}
              >
                Đổi nhân vật 3D
              </button>
            )}
            <button
              type="button"
              className="profile-btn profile-btn--secondary"
              onClick={onClose}
            >
              Close
            </button>
            <button
              type="submit"
              className="profile-btn profile-btn--primary"
              disabled={saving}
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
