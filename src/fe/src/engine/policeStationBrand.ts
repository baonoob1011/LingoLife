/**
 * Centralized Vietnam Police Station exterior configuration.
 * Internal building/room ID ("police-station") stays unchanged for DB, room, and routing compatibility.
 */
export const POLICE_STATION_BRAND = {
  buildingId: "police-station",
  wardTitleVi: "Công an Phường Lá Phong",
  shortTitleVi: "CÔNG AN PHƯỜNG",
  displayName: "Police Station",
  enterPrompt: "Enter Police Station",
  glassPrefix: "PS_Glass",
  simulationNotice:
    "Fictional educational simulation in LifeLingo City. Not connected to real police services.",
  searchAliases: [
    "police",
    "police station",
    "cong an",
    "công an",
    "công an phường",
    "cong an phuong",
  ],
} as const;
