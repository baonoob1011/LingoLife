import { create } from "zustand";
import type { CafeSeat } from "../cafeObjects";
import catalogData from "./catalogData.json";

export interface PharmacyProduct {
  id: number;

  sku: string;

  title: string;

  vi: string;

  category: string;

  family: string;

  price: number;

  ipa: string;

  sentence: string;

  accent: string;

  band: string;

  prescriptionOnly: boolean;

  cellX: number;

  cellY: number;
}

export const pharmacyCatalog: PharmacyProduct[] = catalogData;

export interface PharmacyZone {
  name: string;

  x: number;

  z: number;

  w: number;

  vertical?: boolean;

  prescriptionOnly?: boolean;

  items: PharmacyProduct[];
}

export const pharmacyZones: PharmacyZone[] = [
  {
    name: "Vitamins & Supplements",
    x: -4.5,
    z: -7.6,
    w: 4.8,
    items: pharmacyCatalog.filter(
      (p) => p.category === "Vitamins & Supplements",
    ),
  },
  {
    name: "Oral Care",
    x: -4.5,
    z: -11.4,
    w: 4.8,
    items: pharmacyCatalog.filter((p) => p.category === "Oral Care"),
  },
  {
    name: "Mother & Baby Care",
    x: -4.5,
    z: -15.2,
    w: 4.8,
    items: pharmacyCatalog.filter((p) => p.category === "Mother & Baby Care"),
  },
  {
    name: "Personal Care",
    x: 4.5,
    z: -9.2,
    w: 4.8,
    items: pharmacyCatalog.filter((p) => p.category === "Personal Care"),
  },
  {
    name: "Skincare",
    x: 4.5,
    z: -12.6,
    w: 4.8,
    items: pharmacyCatalog.filter((p) => p.category === "Skincare"),
  },
  {
    name: "First Aid",
    x: 4.5,
    z: -16.0,
    w: 4.8,
    items: pharmacyCatalog.filter((p) => p.category === "First Aid"),
  },
  {
    name: "Medical Equipment",
    x: 8.45,
    z: -13.0,
    w: 5.2,
    vertical: true,
    items: pharmacyCatalog.filter((p) => p.category === "Medical Equipment"),
  },
  {
    name: "Prescription Medicine",
    x: -2.2,
    z: -24.1,
    w: 10.6,
    prescriptionOnly: true,
    items: pharmacyCatalog.filter(
      (p) => p.category === "Prescription Medicine",
    ),
  },
];

export const pharmacySeats: CafeSeat[] = Array.from({ length: 4 }, (_, i) => {
  const z = -2.4 - i * 1.0;
  return {
    id: "pharmacy-wait-" + i,
    label: "Waiting Chair " + (i + 1),
    seatPos: [7.35, 1.18, z],
    standPos: [6.45, z],
    trigger: [6.45, z],
    lookYaw: Math.PI / 2,
    servePos: [6.45, z],
    foodPos: [5.9, 0.56, z],
    drinkPos: [5.9, 0.56, z],
  };
});

export interface PharmacyActor {
  id: string;

  role: string;

  name: string;

  x: number;

  z: number;

  yaw: number;

  staff: boolean;

  variant: number;

  ambientEn: string;

  ambientVi: string;
}

export const pharmacyActors: PharmacyActor[] = [
  {
    id: "pharmacist-consult",
    role: "Pharmacist",
    name: "Dr. Minh",
    x: -2.2,
    z: -21.45,
    yaw: 0,
    staff: true,
    variant: 1,
    ambientEn: "Welcome to FPT Long Chau Pharmacy. How may I assist you today?",
    ambientVi:
      "Chào mừng đến Nhà thuốc FPT Long Châu. Tôi có thể giúp gì cho bạn?",
  },
  {
    id: "pharmacist-rx",
    role: "Prescription Pharmacist",
    name: "Ms. Linh",
    x: -5.6,
    z: -21.45,
    yaw: 0,
    staff: true,
    variant: 2,
    ambientEn:
      "Please show your prescription here. Always read warning labels carefully.",
    ambientVi: "Vui lòng đưa đơn thuốc tại đây. Luôn đọc kỹ nhãn cảnh báo nhé.",
  },
  {
    id: "customer-service",
    role: "Customer Service",
    name: "Mr. Huy",
    x: 1.2,
    z: -21.45,
    yaw: 0,
    staff: true,
    variant: 0,
    ambientEn:
      "Vitamins are in Aisle 1 on the left, and Skincare is on the right.",
    ambientVi: "Vitamin ở dãy 1 bên trái, còn Chăm sóc da ở bên phải ạ.",
  },
  {
    id: "cashier",
    role: "Cashier",
    name: "Ms. Trang",
    x: -5.5,
    z: -2.05,
    yaw: Math.PI,
    staff: true,
    variant: 3,
    ambientEn:
      "You can pay by cash or card here. Would you like a paper receipt?",
    ambientVi:
      "Bạn có thể thanh toán tiền mặt hoặc thẻ tại đây. Bạn có cần hóa đơn không?",
  },
  {
    id: "shopper",
    role: "Shopping Customer",
    name: "Anna",
    x: -1.65,
    z: -9.5,
    yaw: -Math.PI / 2,
    staff: false,
    variant: 4,
    ambientEn:
      "Excuse me, I'm comparing SPF50+ sunscreen and gentle moisturizer.",
    ambientVi:
      "Xin lỗi, mình đang xem kem chống nắng SPF50+ và kem dưỡng ẩm dịu nhẹ.",
  },
  {
    id: "waiter",
    role: "Waiting Customer",
    name: "David",
    x: 6.35,
    z: -4.4,
    yaw: Math.PI / 2,
    staff: false,
    variant: 5,
    ambientEn:
      "My queue number is A043. The pharmacist consultation counter is very helpful.",
    ambientVi: "Số thứ tự của tôi là A043. Quầy tư vấn dược sĩ rất nhiệt tình.",
  },
];

export interface LearningScenario {
  id: string;

  title: string;

  promptEn: string;

  promptVi: string;

  replyEn: string;

  replyVi: string;

  role: "pharmacist" | "cashier";

  xp: number;
}

export const pharmacyScenarios: LearningScenario[] = [
  {
    id: "find-product",
    title: "1. Finding a product",
    promptEn: "Excuse me, where can I find toothpaste?",
    promptVi: "Xin lỗi, tôi có thể tìm kem đánh răng ở đâu?",
    replyEn:
      "Toothpaste is in the Oral Care aisle on your left, second shelf from the entrance. We have Fresh Mint and Sensitive formulas.",
    replyVi:
      "Kem đánh răng ở dãy Chăm sóc răng miệng bên trái, kệ thứ hai từ cửa vào. Chúng tôi có loại bạc hà và cho răng nhạy cảm.",
    role: "pharmacist",
    xp: 10,
  },
  {
    id: "ask-assistance",
    title: "2. Asking for assistance",
    promptEn: "Could I speak to a pharmacist, please?",
    promptVi: "Cho tôi gặp dược sĩ được không?",
    replyEn:
      "Of course! You are at the Pharmacist Consultation counter now. How can I help you practice pharmacy English today?",
    replyVi:
      "Dĩ nhiên rồi! Bạn đang ở quầy Tư vấn Dược sĩ. Hôm nay tôi có thể giúp bạn luyện tiếng Anh nhà thuốc thế nào?",
    role: "pharmacist",
    xp: 10,
  },
  {
    id: "describe-symptoms",
    title: "3. Describing symptoms",
    promptEn: "I have a headache and a sore throat.",
    promptVi: "Tôi bị đau đầu và đau họng.",
    replyEn:
      "I'm sorry to hear that. In this English learning simulation, I cannot diagnose or prescribe medicine—please consult a licensed doctor in real life. For comfort vocabulary, check hydration electrolytes or cooling gel sheets!",
    replyVi:
      "Rất tiếc khi nghe vậy. Trong mô phỏng học tiếng Anh này, tôi không chẩn đoán hay kê đơn—hãy khám bác sĩ ngoài đời thực nhé. Để học từ vựng, bạn có thể xem gói điện giải hoặc miếng dán hạ nhiệt!",
    role: "pharmacist",
    xp: 15,
  },
  {
    id: "ask-prescriptions",
    title: "4. Asking about prescriptions",
    promptEn: "Do I need a prescription for this?",
    promptVi: "Tôi có cần đơn thuốc cho loại này không?",
    replyEn:
      "Items in the blue Prescription Medicine cabinets behind our counter require a doctor's prescription. Over-the-counter vitamins, skincare, and first aid items in the aisles do not.",
    replyVi:
      "Thuốc trong tủ kê đơn màu xanh phía sau quầy cần đơn bác sĩ. Các sản phẩm vitamin, chăm sóc da và sơ cứu ngoài kệ thì không cần.",
    role: "pharmacist",
    xp: 15,
  },
  {
    id: "understand-packaging",
    title: "5. Understanding packaging",
    promptEn: "What does this warning label mean?",
    promptVi: "Nhãn cảnh báo này có nghĩa là gì?",
    replyEn:
      "Warning labels explain safe storage, allergy cautions, and when to ask a doctor. Always check the expiration date and active ingredients before purchasing any healthcare item.",
    replyVi:
      "Nhãn cảnh báo hướng dẫn bảo quản an toàn, lưu ý dị ứng và khi nào cần hỏi bác sĩ. Luôn kiểm tra hạn sử dụng và thành phần trước khi mua nhé.",
    role: "pharmacist",
    xp: 15,
  },
  {
    id: "ask-price",
    title: "6. Asking about prices",
    promptEn: "How much does this thermometer cost?",
    promptVi: "Chiếc nhiệt kế này giá bao nhiêu?",
    replyEn:
      "The Digital Thermometer in our Medical Equipment glass cabinet on the right wall is $12.90, and the contactless Forehead Thermometer is $29.50.",
    replyVi:
      "Nhiệt kế điện tử trong tủ kính Thiết bị y tế bên tường phải giá $12.90, còn nhiệt kế hồng ngoại trán giá $29.50 ạ.",
    role: "pharmacist",
    xp: 10,
  },
  {
    id: "checkout-card",
    title: "7. Checkout payment",
    promptEn: "Can I pay by card?",
    promptVi: "Tôi có thể thanh toán bằng thẻ không?",
    replyEn:
      "Yes, we accept both card and cash at the FPT Long Chau checkout counter! Just choose Pay by Card below when you are ready.",
    replyVi:
      "Có ạ, quầy thu ngân FPT Long Châu nhận cả thẻ và tiền mặt! Bạn chỉ cần chọn Thanh toán thẻ bên dưới khi sẵn sàng nhé.",
    role: "cashier",
    xp: 10,
  },
  {
    id: "ask-receipt",
    title: "8. Asking for a receipt",
    promptEn: "Could I have a receipt, please?",
    promptVi: "Cho tôi xin hóa đơn được không?",
    replyEn:
      "Certainly! Your itemized FPT Long Chau receipt is printed right after payment, along with your shopping bag.",
    replyVi:
      "Chắc chắn rồi! Hóa đơn chi tiết FPT Long Châu sẽ được in ngay sau khi thanh toán cùng túi mua hàng của bạn.",
    role: "cashier",
    xp: 10,
  },
];

// Simplified AABB colliders [minX, minZ, maxX, maxZ] matching Blender geometry
export const pharmacyWalls: [number, number, number, number][] = [
  // 6 double-sided aisles
  ...pharmacyZones
    .filter((z) => !z.vertical && !z.prescriptionOnly)
    .map(
      ({ x, z, w }) =>
        [x - w / 2 - 0.05, z - 0.5, x + w / 2 + 0.05, z + 0.5] as [
          number,
          number,
          number,
          number,
        ],
    ),
  // Medical Equipment cabinet (right wall)
  [8.02, -15.65, 9.0, -10.35],
  // Consultation counter & staff-only rear area (keeps players in public space)
  [-9.0, -25.0, 9.0, -19.85],
  // Checkout counter (front-left)
  [-7.9, -3.45, -3.1, -2.35],
  // Basket stand
  [-2.52, -1.85, -1.88, -1.35],
  // Waiting chairs & tables & water dispenser
  [7.05, -5.85, 7.85, -2.0],
  [5.55, -3.25, 6.25, -2.55],
  [5.55, -5.25, 6.25, -4.55],
  [7.9, -1.9, 8.5, -1.3],
  // Public NPCs (Anna & David)
  [-1.95, -9.8, -1.35, -9.2],
  [6.05, -4.7, 6.65, -4.1],
];

export const formatUsd = (cents: number) =>
  cents <= 0 ? "Rx Only" : "$" + (cents / 100).toFixed(2);

export function pharmacyAction(x: number, z: number): string {
  // Basket stand near entrance
  if (Math.hypot(x + 2.2, z + 1.6) < 1.35) return "Pick up Shopping Basket";
  // Separate Checkout Counter (front-left)
  if (x < -2.8 && z > -5.2 && z < -1.2) return "Checkout · Cashier";
  // Large Pharmacist Consultation & Prescriptions Counter (back)
  if (z < -17.6 && x < 4.2) {
    if (x < -3.8) return "Ask Pharmacist · Prescriptions";
    if (x > -0.4) return "Ask Customer Service";
    return "Ask Pharmacist · Consultation";
  }
  // Medical Equipment glass display cabinet on right wall
  if (x > 6.5 && z < -10.0 && z > -16.0) return "Inspect Medical Equipment";
  // Self-serve aisles
  const zone = pharmacyZones.find(
    (a) =>
      !a.vertical &&
      !a.prescriptionOnly &&
      Math.abs(a.x - x) < a.w / 2 + 0.55 &&
      Math.abs(a.z - z) < 1.65,
  );
  if (zone) return "Inspect " + zone.name;
  // Nearby shopping / waiting NPCs
  const shopper = pharmacyActors.find(
    (a) => !a.staff && Math.hypot(a.x - x, a.z - z) < 1.35,
  );
  if (shopper) return "Talk to " + shopper.name;
  return "";
}

export interface Receipt {
  id: string;

  method: string;

  total: number;

  items: PharmacyProduct[];

  timestamp: string;
}

export const usePharmacy = create(() => ({
  panel: "",
  basket: false,
  items: [] as number[],
  completedScenarios: [] as string[],
  xpEarned: 0,
  lastReceipt: null as Receipt | null,
  showVietnamese: true,
}));
