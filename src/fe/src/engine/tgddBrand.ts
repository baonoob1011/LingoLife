/**
 * Centralized The Gioi Di Dong (thegioididong.com) electronics store brand configuration.
 * Internal building/room ID ("pet-shop") stays unchanged for DB, room, and routing compatibility.
 */
export const TGDD_BRAND = {
  brandId: "thegioididong",
  buildingId: "pet-shop",
  category: "ELECTRONICS_STORE",
  displayName: "The Gioi Di Dong",
  domain: "thegioididong.com",
  enterPrompt: "Enter The Gioi Di Dong",
  openingHours: "08:00–22:00",
  glassPrefix: "TGDD_Glass",
  role: "Consultant",
  mission:
    "Ask the electronics consultant about a smartphone or laptop at The Gioi Di Dong.",
  description:
    "Explore smartphones, laptops, tablets, smartwatches, and accessories at The Gioi Di Dong (thegioididong.com).",
  vocabulary: [
    "smartphone",
    "laptop",
    "warranty",
    "installment",
    "trade-in",
    "accessories",
  ],
  dialogue: [
    "Welcome to The Gioi Di Dong! Are you looking for a smartphone, laptop, or tablet today?",
    "Could you tell me about the warranty service and 0% installment payment?",
    "Of course! All devices include official warranty and flexible installment plans.",
  ],
} as const;
