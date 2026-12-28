import { useEffect, useState, type FormEvent } from "react";
import { useAuthStore, type PlayerSettingsDto } from "../auth";
import { localPlayerRuntime } from "../../engine/multiplayerRuntime";

const LOCAL_GRAPHICS_KEY = "lifelingo_device_graphics_v1";

export interface DeviceGraphicsSettings {
  quality: number;

  fpsLimit: number;

  renderDistance: number;

  shadowQuality: "off" | "low" | "high";

  antialiasing: boolean;
}

export function loadDeviceGraphicsSettings(): DeviceGraphicsSettings {
  try {
    const raw = window.localStorage.getItem(LOCAL_GRAPHICS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DeviceGraphicsSettings>;
      return {
        quality: typeof parsed.quality === "number" ? parsed.quality : 1,
        fpsLimit: typeof parsed.fpsLimit === "number" ? parsed.fpsLimit : 60,
        renderDistance:
          typeof parsed.renderDistance === "number"
            ? parsed.renderDistance
            : 80,
        shadowQuality: parsed.shadowQuality ?? "low",
        antialiasing: parsed.antialiasing ?? true,
      };
    }
  } catch {
    // Ignore storage errors.
  }
  return {
    quality: 1,
    fpsLimit: 60,
    renderDistance: 80,
    shadowQuality: "low",
    antialiasing: true,
  };
}

export function saveDeviceGraphicsSettings(s: DeviceGraphicsSettings): void {
  try {
    window.localStorage.setItem(LOCAL_GRAPHICS_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors.
  }
}

export function SettingsModal({
  open,
  onClose,
  quality,
  onQualityChange,
}: {
  open: boolean;
  onClose: () => void;
  quality: number;
  onQualityChange: (q: number) => void;
}) {
  const settings = useAuthStore((s) => s.bootstrap?.settings);
  const updateSettings = useAuthStore((s) => s.updateSettings);

  const [form, setForm] = useState<PlayerSettingsDto>(() => ({
    masterVolume: settings?.masterVolume ?? 100,
    musicVolume: settings?.musicVolume ?? 70,
    soundVolume: settings?.soundVolume ?? 80,
    voiceVolume: settings?.voiceVolume ?? 100,
    mouseSensitivity: settings?.mouseSensitivity ?? 1.0,
    subtitlesEnabled: settings?.subtitlesEnabled ?? true,
    interfaceLanguage: settings?.interfaceLanguage ?? "en-US",
  }));
  const [graphics, setGraphics] = useState<DeviceGraphicsSettings>(() => ({
    ...loadDeviceGraphicsSettings(),
    quality,
  }));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (settings) {
      setForm(settings);
      localPlayerRuntime.mouseSensitivity = settings.mouseSensitivity;
    }
  }, [settings]);

  if (!open) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setStatus("");
    try {
      const saved = await updateSettings(form);
      localPlayerRuntime.mouseSensitivity = saved.mouseSensitivity;
      saveDeviceGraphicsSettings(graphics);
      onQualityChange(graphics.quality);
      setStatus("Settings saved.");
    } catch (err) {
      setStatus(
        err instanceof Error ? err.message : "Failed to save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Settings"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        background: "rgba(10, 14, 20, 0.72)",
        backdropFilter: "blur(8px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <form
        onSubmit={onSubmit}
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#18212d",
          color: "#f8f4ee",
          borderRadius: 16,
          padding: 24,
          border: "1px solid rgba(255, 224, 185, 0.25)",
          display: "flex",
          flexDirection: "column",
          gap: 12,
          fontFamily: "system-ui, sans-serif",
          maxHeight: "90vh",
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0, fontSize: 18 }}>Player & Device Settings</h2>
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              color: "#cfd8e3",
              fontSize: 18,
              cursor: "pointer",
            }}
          >
            ✕
          </button>
        </div>

        <label style={{ fontSize: 13 }}>
          Master Volume ({form.masterVolume}%)
          <input
            type="range"
            min={0}
            max={100}
            value={form.masterVolume}
            onChange={(e) =>
              setForm({ ...form, masterVolume: Number(e.target.value) })
            }
            style={{ width: "100%" }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          Music Volume ({form.musicVolume}%)
          <input
            type="range"
            min={0}
            max={100}
            value={form.musicVolume}
            onChange={(e) =>
              setForm({ ...form, musicVolume: Number(e.target.value) })
            }
            style={{ width: "100%" }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          Sound Effects ({form.soundVolume}%)
          <input
            type="range"
            min={0}
            max={100}
            value={form.soundVolume}
            onChange={(e) =>
              setForm({ ...form, soundVolume: Number(e.target.value) })
            }
            style={{ width: "100%" }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          Voice Volume ({form.voiceVolume}%)
          <input
            type="range"
            min={0}
            max={100}
            value={form.voiceVolume}
            onChange={(e) =>
              setForm({ ...form, voiceVolume: Number(e.target.value) })
            }
            style={{ width: "100%" }}
          />
        </label>
        <label style={{ fontSize: 13 }}>
          Mouse Sensitivity ({form.mouseSensitivity.toFixed(2)}x)
          <input
            type="range"
            min={0.2}
            max={3.0}
            step={0.1}
            value={form.mouseSensitivity}
            onChange={(e) =>
              setForm({ ...form, mouseSensitivity: Number(e.target.value) })
            }
            style={{ width: "100%" }}
          />
        </label>
        <label
          style={{
            display: "flex",
            gap: 8,
            alignItems: "center",
            fontSize: 13,
          }}
        >
          <input
            type="checkbox"
            checked={form.subtitlesEnabled}
            onChange={(e) =>
              setForm({ ...form, subtitlesEnabled: e.target.checked })
            }
          />
          Enable Subtitles
        </label>
        <label style={{ fontSize: 13 }}>
          Interface Language
          <select
            value={form.interfaceLanguage}
            onChange={(e) =>
              setForm({ ...form, interfaceLanguage: e.target.value })
            }
            style={{
              width: "100%",
              marginTop: 4,
              padding: 8,
              borderRadius: 8,
              background: "#0f161f",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            <option value="en-US">English (US)</option>
            <option value="vi-VN">Tiếng Việt</option>
          </select>
        </label>

        <hr style={{ borderColor: "rgba(255,255,255,0.1)", width: "100%" }} />

        <label style={{ fontSize: 13 }}>
          Graphics Quality (Device Local)
          <select
            value={graphics.quality}
            onChange={(e) =>
              setGraphics({ ...graphics, quality: Number(e.target.value) })
            }
            style={{
              width: "100%",
              marginTop: 4,
              padding: 8,
              borderRadius: 8,
              background: "#0f161f",
              color: "#fff",
              border: "1px solid rgba(255,255,255,0.2)",
            }}
          >
            <option value={0}>Low</option>
            <option value={1}>Medium</option>
            <option value={2}>High</option>
            <option value={3}>Ultra</option>
          </select>
        </label>

        {status && (
          <div style={{ fontSize: 12, color: "#9ee6c2" }} role="status">
            {status}
          </div>
        )}

        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              background: "rgba(255,255,255,0.1)",
              color: "#fff",
              border: "none",
              cursor: "pointer",
            }}
          >
            Close
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{
              padding: "8px 16px",
              borderRadius: 8,
              background: "#e07a3d",
              color: "#fff",
              border: "none",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {saving ? "Saving..." : "Save Settings"}
          </button>
        </div>
      </form>
    </div>
  );
}
