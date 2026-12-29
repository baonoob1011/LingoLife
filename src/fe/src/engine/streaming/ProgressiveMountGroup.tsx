import { useEffect, useRef, type ReactNode } from "react";
import { useProgressiveMount } from "./useStreamedGltf";

export function ProgressiveMountGroup({
  children,
  enabled,
  id,
  onMounted,
  priority,
}: {
  children: ReactNode;
  enabled: boolean;
  id: string;
  onMounted?: () => void;
  priority: number;
}) {
  const mounted = useProgressiveMount(id, enabled, priority);
  const reported = useRef(false);

  useEffect(() => {
    if (!mounted || reported.current) return;
    reported.current = true;
    onMounted?.();
  }, [mounted, onMounted]);

  return mounted ? <>{children}</> : null;
}
