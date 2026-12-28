import { Component, type ErrorInfo, type ReactNode } from "react";

interface OptionalBoundaryProps {
  label: string;

  children: ReactNode;
}

interface OptionalBoundaryState {
  failed: boolean;
}

/**
 * Isolates non-critical 3D assets (optional buildings, shop windows, NPCs,
 * vehicles, remote players) so a single failed asset never blocks entering
 * Maple Street or crashes the entire Canvas.
 */
export class OptionalAssetBoundary extends Component<
  OptionalBoundaryProps,
  OptionalBoundaryState
> {
  state: OptionalBoundaryState = { failed: false };

  static getDerivedStateFromError(): OptionalBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.warn(
      `[World] Optional 3D asset "${this.props.label}" failed to load:`,
      error,
      info.componentStack,
    );
  }

  render(): ReactNode {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

interface RequiredBoundaryProps {
  onError: (message: string) => void;

  children: ReactNode;
}

interface RequiredBoundaryState {
  failed: boolean;
}

/**
 * Catches fatal load/render failures in required Maple Street components
 * (Streets, County, LocalPlayerSync, Walk, or WebGL Canvas) and surfaces a
 * recoverable error state with retry instead of hanging on loading forever.
 */
export class RequiredSceneBoundary extends Component<
  RequiredBoundaryProps,
  RequiredBoundaryState
> {
  state: RequiredBoundaryState = { failed: false };

  static getDerivedStateFromError(): RequiredBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      "[World] Required Maple Street scene failed to load:",
      error,
      info.componentStack,
    );
    const detail = error?.message?.trim();
    this.props.onError(
      detail
        ? `Unable to load Maple Street (${detail}).`
        : "Unable to load Maple Street assets.",
    );
  }

  render(): ReactNode {
    if (this.state.failed) return null;
    return this.props.children;
  }
}
