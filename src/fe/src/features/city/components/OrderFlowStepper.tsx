import { Check, X } from "lucide-react";

type OrderFlowStepperProps = {
  activeStep: number;

  busy: boolean;

  canOpenMenu: boolean;

  menuOpen: boolean;

  onToggleMenu: () => void;

  onClose: () => void;
};

const STEPS = [
  { id: 1, label: "Greet" },
  { id: 2, label: "Talk & Order" },
  { id: 3, label: "Confirm & Pay" },
  { id: 4, label: "Enjoy" },
] as const;

export function OrderFlowStepper({
  activeStep,
  busy,
  canOpenMenu,
  menuOpen,
  onToggleMenu,
  onClose,
}: OrderFlowStepperProps) {
  return (
    <nav className="order-flow-stepper" aria-label="Ordering steps">
      {STEPS.map((step) => {
        const done = activeStep > step.id;
        const current = activeStep === step.id;
        const clickable = step.id === 2 && canOpenMenu;
        return (
          <button
            key={step.id}
            type="button"
            className={`order-flow-step${current ? " current" : ""}${done ? " done" : ""}`}
            aria-pressed={step.id === 2 ? menuOpen : undefined}
            disabled={!clickable || busy}
            onClick={() => {
              if (step.id === 2) onToggleMenu();
            }}
          >
            <span className="order-flow-badge">
              {done ? <Check size={12} aria-hidden="true" /> : step.id}
            </span>
            <span>{step.label}</span>
          </button>
        );
      })}
      <button
        className="staff-close-btn"
        type="button"
        aria-label="Close · Esc"
        onClick={onClose}
      >
        <X size={16} aria-hidden="true" />
        <span>Esc</span>
      </button>
    </nav>
  );
}
