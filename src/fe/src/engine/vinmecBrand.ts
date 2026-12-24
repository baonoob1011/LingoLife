/**
 * Centralized Vinmec International Clinic exterior brand configuration.
 * Internal building/room ID ("dental-clinic") stays unchanged for DB, room, and routing compatibility.
 */
export const VINMEC_BRAND = {
  brandId: "vinmec",
  buildingId: "dental-clinic",
  displayName: "Vinmec International Clinic",
  shortName: "VINMEC",
  subtitle: "INTERNATIONAL CLINIC",
  enterPrompt: "Enter Vinmec",
  openingHours: "07:30–20:00",
  role: "Clinic Receptionist",
  glassPrefix: "VM_Glass",
  item: "clinic appointment",
  topic: "Healthcare",
  vocabulary: ["appointment", "checkup", "insurance", "waiting room"],
  mission: "Ask the receptionist about booking a clinic appointment.",
  dialogue: [
    "Welcome to Vinmec. How can I help you today?",
    "I would like to book a clinic appointment, please.",
    "Certainly. I can help you with the appointment process.",
  ],
  description: "Practice asking the Vinmec receptionist about an appointment.",
} as const;
