import { useEffect, useRef } from "react";
import type { AdminSectionId } from "../config/navigation";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export interface UseAdminShortcutsOptions {
  onToggleCommandPalette: () => void;

  onToggleSidebar: () => void;

  onSelectSection: (section: AdminSectionId) => void;

  onRefresh: () => void;

  onToggleShortcuts: () => void;
}

export function useAdminShortcuts({
  onToggleCommandPalette,
  onToggleSidebar,
  onSelectSection,
  onRefresh,
  onToggleShortcuts,
}: UseAdminShortcutsOptions) {
  const gPrefixRef = useRef<number>(0);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onToggleCommandPalette();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        onToggleSidebar();
        return;
      }
      if (isEditableTarget(e.target) || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const key = e.key.toLowerCase();
      const now = Date.now();
      if (now - gPrefixRef.current < 900) {
        gPrefixRef.current = 0;
        if (key === "o") onSelectSection("overview");
        else if (key === "u") onSelectSection("users");
        else if (key === "r") onSelectSection("roles");
        else if (key === "b") onSelectSection("buildings");
        else if (key === "a") onSelectSection("assets");
        return;
      }

      if (key === "g") {
        gPrefixRef.current = now;
        return;
      }
      if (key === "r") {
        e.preventDefault();
        onRefresh();
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        onToggleShortcuts();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    onRefresh,
    onSelectSection,
    onToggleCommandPalette,
    onToggleShortcuts,
    onToggleSidebar,
  ]);
}
