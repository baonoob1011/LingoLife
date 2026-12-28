import { useCallback, useState } from "react";

export interface AdminActivityEntry {
  id: string;

  level: "success" | "error" | "info";

  title: string;

  detail: string;

  timestamp: Date;

  read: boolean;
}

const MAX_ENTRIES = 25;

export function useAdminActivityLog() {
  const [entries, setEntries] = useState<AdminActivityEntry[]>([]);

  const pushActivity = useCallback(
    (level: AdminActivityEntry["level"], title: string, detail: string) => {
      const entry: AdminActivityEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        level,
        title,
        detail,
        timestamp: new Date(),
        read: false,
      };
      setEntries((prev) => [entry, ...prev].slice(0, MAX_ENTRIES));
    },
    [],
  );

  const markAllRead = useCallback(() => {
    setEntries((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const clearLog = useCallback(() => {
    setEntries([]);
  }, []);

  const unreadCount = entries.filter((e) => !e.read).length;

  return {
    entries,
    unreadCount,
    pushActivity,
    markAllRead,
    clearLog,
  };
}
