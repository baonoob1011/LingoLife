import type {
  TableOrderFood,
  TableOrderItem,
} from "../../engine/cafeSimulation";

export const serverPersona = {
  name: "Maya",
  role: "Server",
  gender: "female" as const,
};

export type DrinkOption = {
  id: string;
  name: string;
  vi: string;
  price: number;
  color: string;
  defaultIced: boolean;
  pattern: RegExp;
};

export type FoodOption = {
  id: string;
  emoji: string;
  name: string;
  vi: string;
  price: number;
  kind: Exclude<TableOrderFood, "none">;
  pattern: RegExp;
};

export const TABLE_DRINKS: DrinkOption[] = [
  {
    id: "latte",
    name: "Oat Latte",
    vi: "Latte sữa yến mạch",
    price: 4.5,
    color: "#bc8f65",
    defaultIced: true,
    pattern: /\b(latte|oat latte)\b/i,
  },
  {
    id: "macchiato",
    name: "Caramel Macchiato",
    vi: "Caramel Macchiato",
    price: 5.25,
    color: "#c99256",
    defaultIced: true,
    pattern: /\b(caramel|macchiato)\b/i,
  },
  {
    id: "matcha",
    name: "Matcha Latte",
    vi: "Matcha Latte",
    price: 5.0,
    color: "#5f9850",
    defaultIced: true,
    pattern: /\b(matcha|green tea latte)\b/i,
  },
  {
    id: "coldbrew",
    name: "Cold Brew",
    vi: "Cà phê ủ lạnh Cold Brew",
    price: 4.25,
    color: "#3d2518",
    defaultIced: true,
    pattern: /\b(cold brew|coldbrew)\b/i,
  },
  {
    id: "mocha",
    name: "Dark Cocoa Mocha",
    vi: "Mocha sô-cô-la đậm",
    price: 5.0,
    color: "#5b3522",
    defaultIced: false,
    pattern: /\b(mocha|chocolate coffee)\b/i,
  },
  {
    id: "americano",
    name: "Americano",
    vi: "Cà phê Americano",
    price: 3.75,
    color: "#432818",
    defaultIced: false,
    pattern: /\b(americano|black coffee|espresso|coffee)\b/i,
  },
  {
    id: "chai",
    name: "Chai Tea Latte",
    vi: "Trà sữa gia vị Chai",
    price: 4.75,
    color: "#b77e4e",
    defaultIced: false,
    pattern: /\b(chai)\b/i,
  },
  {
    id: "frappuccino",
    name: "Caramel Frappuccino",
    vi: "Caramel Frappuccino đá xay",
    price: 5.75,
    color: "#c7935b",
    defaultIced: true,
    pattern: /\b(frappuccino|frap|java chip|mocha frap)\b/i,
  },
  {
    id: "refresher",
    name: "Strawberry Açaí Refresher",
    vi: "Trà trái cây Strawberry Açaí",
    price: 4.75,
    color: "#d95b72",
    defaultIced: true,
    pattern: /\b(refresher|strawberry|acai|açaí)\b/i,
  },
  {
    id: "tea",
    name: "Jasmine Tea",
    vi: "Trà hoa nhài",
    price: 3.5,
    color: "#c6a346",
    defaultIced: false,
    pattern: /\b(jasmine|tea)\b/i,
  },
];

export const TABLE_FOODS: FoodOption[] = [
  {
    id: "croissant",
    emoji: "🥐",
    name: "Butter Croissant",
    vi: "Bánh sừng bò bơ",
    price: 3.5,
    kind: "croissant",
    pattern: /\b(croissant|pastry|pastries)\b/i,
  },
  {
    id: "cake",
    emoji: "🍰",
    name: "Chocolate Cake",
    vi: "Bánh kem dâu sô-cô-la",
    price: 5.5,
    kind: "cake",
    pattern: /\b(cake|strawberry cake|chocolate cake|dessert)\b/i,
  },
  {
    id: "muffin",
    emoji: "🧁",
    name: "Blueberry Muffin",
    vi: "Bánh muffin việt quất",
    price: 3.75,
    kind: "muffin",
    pattern: /\b(muffin|blueberry)\b/i,
  },
  {
    id: "sandwich",
    emoji: "🥪",
    name: "Turkey Sandwich",
    vi: "Bánh mì gà tây bơ",
    price: 7.5,
    kind: "sandwich",
    pattern: /\b(sandwich|turkey|avocado|panini|lunch)\b/i,
  },
  {
    id: "cookie",
    emoji: "🍪",
    name: "Almond Cookie",
    vi: "Bánh quy hạnh nhân",
    price: 3.0,
    kind: "cookie",
    pattern: /\b(cookie|biscuit|almond)\b/i,
  },
];

export type TableBuilderState = {
  drinkId: string | null;
  foodId: string | null;
  size: "small" | "medium" | "large";
  temp: "iced" | "hot";
  milk: "regular" | "oat milk" | "almond milk";
  extras: string[];
};

export type TableQuickScenario = {
  id: string;
  level: string;
  titleVi: string;
  mayaEn: string;
  mayaVi: string;
  sampleEn: string;
  sampleVi: string;
  tipVi: string;
};

export const TABLE_QUICK_SCENARIOS: TableQuickScenario[] = [
  {
    id: "combo",
    level: "A1",
    titleVi: "Gọi combo nước + bánh",
    mayaEn: "Hi! What can I bring out to your table today?",
    mayaVi:
      "Chào bạn! Hôm nay mình mang đồ uống hay bánh gì ra bàn cho bạn nhé?",
    sampleEn:
      "Could I get a medium iced matcha latte and a warm butter croissant, please?",
    sampleVi:
      "Cho mình 1 ly matcha latte đá size vừa và 1 bánh sừng bò nóng nhé?",
    tipVi: 'Dùng "Could I get ... and ..., please?" rất tự nhiên ở quán Mỹ.',
  },
  {
    id: "recommend",
    level: "A2",
    titleVi: "Hỏi món ngon & chỉnh sữa/đá",
    mayaEn: "Would you like to hear today's barista favorites?",
    mayaVi: "Bạn có muốn nghe mấy món bán chạy nhất hôm nay không?",
    sampleEn: "What do you recommend? I like iced drinks, not too sweet.",
    sampleVi: "Bạn gợi ý món nào ngon? Mình thích đồ lạnh, đừng quá ngọt.",
    tipVi:
      'Hỏi "What do you recommend?" để nghe nhân viên tư vấn như ngoài đời thật.',
  },
  {
    id: "extras",
    level: "A2",
    titleVi: "Xin nước lọc, khăn giấy & Wi-Fi",
    mayaEn: "Can I grab anything else for your table?",
    mayaVi: "Mình có thể lấy thêm gì cho bàn bạn không?",
    sampleEn:
      "Could I also get a glass of iced water and the Wi-Fi password, please?",
    sampleVi: "Cho mình xin thêm 1 ly nước lọc đá và mật khẩu Wi-Fi nữa nhé?",
    tipVi: 'Ở Mỹ nước lọc ("a glass of water") luôn miễn phí tại quán.',
  },
  {
    id: "check",
    level: "B1",
    titleVi: "Xin hóa đơn & thanh toán tại bàn",
    mayaEn: "How is everything tasting over here?",
    mayaVi: "Đồ uống và bánh hôm nay bạn thấy thế nào?",
    sampleEn:
      "Everything was delicious! Could I get the check when you have a moment?",
    sampleVi: "Mọi thứ rất ngon! Lúc nào tiện cho mình xin hóa đơn nhé?",
    tipVi:
      '"Could I get the check?" là cách gọi tính tiền chuẩn Mỹ (Anh gọi "bill").',
  },
];

export function formatMoney(n: number) {
  return `$${n.toFixed(2)}`;
}

export function buildNaturalOrderSentence(s: TableBuilderState): {
  en: string;
  vi: string;
  total: string;
} {
  const drink = TABLE_DRINKS.find((d) => d.id === s.drinkId);
  const food = TABLE_FOODS.find((f) => f.id === s.foodId);
  const partsEn: string[] = [];
  const partsVi: string[] = [];
  let total = 0;

  if (drink) {
    total +=
      drink.price + (s.size === "large" ? 0.75 : s.size === "small" ? -0.5 : 0);
    const mods: string[] = [];
    if (s.milk !== "regular") mods.push(`with ${s.milk}`);
    const drinkExtras = s.extras.filter(
      (e) => e === "less ice" || e === "half sweet" || e === "an extra shot",
    );
    if (drinkExtras.length) mods.push(drinkExtras.join(", "));
    const modText = mods.length ? ` ${mods.join(", ")}` : "";
    const tempWord = drink.id === "coldbrew" ? "" : `${s.temp} `;
    partsEn.push(
      `a ${s.size} ${tempWord}${drink.name.toLowerCase()}${modText}`,
    );
    partsVi.push(
      `1 ly ${drink.vi} (${s.temp === "iced" ? "đá" : "nóng"}, size ${s.size})`,
    );
  }

  if (food) {
    total += food.price;
    partsEn.push(`a ${food.name.toLowerCase()}`);
    partsVi.push(`1 phần ${food.vi}`);
  }

  const tableExtras = s.extras.filter(
    (e) => e === "a glass of iced water" || e === "some extra napkins",
  );
  if (tableExtras.length) {
    partsEn.push(...tableExtras);
    partsVi.push(
      ...tableExtras.map((e) =>
        e.includes("water") ? "1 ly nước lọc đá" : "thêm khăn giấy",
      ),
    );
  }

  if (!partsEn.length) {
    return {
      en: "Hi! What do you recommend today?",
      vi: "Chào bạn! Hôm nay quán có món nào ngon nhất?",
      total: "$0.00",
    };
  }

  const joinedEn =
    partsEn.length === 1
      ? partsEn[0]
      : `${partsEn.slice(0, -1).join(", ")} and ${partsEn[partsEn.length - 1]}`;
  return {
    en: `Hi! Could I get ${joinedEn}, please?`,
    vi: `Chào bạn! Cho mình ${partsVi.join(" và ")} nhé!`,
    total: formatMoney(total),
  };
}

export type ParsedTableReply =
  | {
      kind: "order";
      item: TableOrderItem;
      replyEn: string;
      replyVi: string;
    }
  | {
      kind: "info";
      replyEn: string;
      replyVi: string;
    };

export function parseFreeformTableOrder(
  raw: string,
  fallback: TableBuilderState,
): ParsedTableReply {
  const text = raw.trim();
  const wantsWifi = /\b(wi-?fi|password|internet)\b/i.test(text);
  const wantsCheck = /\b(check|bill|pay|receipt|card|cash|total)\b/i.test(text);
  const wantsRecommend =
    /\b(recommend|popular|favorite|special|best|suggest)\b/i.test(text);
  const wantsWaterOnly =
    /\b(water|napkin|napkins|straw)\b/i.test(text) &&
    !TABLE_DRINKS.some((d) => d.pattern.test(text)) &&
    !TABLE_FOODS.some((f) => f.pattern.test(text));

  const matchOrder = [
    "frappuccino",
    "refresher",
    "matcha",
    "chai",
    "macchiato",
    "coldbrew",
    "mocha",
    "americano",
    "latte",
    "tea",
  ];
  const matchedDrink = matchOrder
    .map((id) => TABLE_DRINKS.find((d) => d.id === id)!)
    .find((d) => d.pattern.test(text));
  const matchedFood = TABLE_FOODS.find((f) => f.pattern.test(text));

  if (matchedDrink || matchedFood) {
    const isIced = /\b(iced|cold|ice)\b/i.test(text)
      ? true
      : /\b(hot|warm)\b/i.test(text)
        ? false
        : (matchedDrink?.defaultIced ?? fallback.temp === "iced");
    const drinkName = matchedDrink
      ? matchedDrink.id === "coldbrew"
        ? "Cold Brew"
        : `${isIced ? "Iced" : "Hot"} ${matchedDrink.name}`
      : "";
    const foodKind: TableOrderFood = matchedFood ? matchedFood.kind : "none";
    const foodName = matchedFood ? matchedFood.name : "";
    const sum = (matchedDrink?.price ?? 0) + (matchedFood?.price ?? 0);
    const totalPrice = formatMoney(sum);
    const itemsLabel =
      drinkName && foodName
        ? `${drinkName} and a ${foodName}`
        : drinkName || `a ${foodName}`;
    const wifiAddon = wantsWifi
      ? " Also, our Wi-Fi is StarbucksGuest (password: coffee2026)!"
      : "";
    return {
      kind: "order",
      item: {
        drinkName,
        drinkColor: matchedDrink?.color ?? "#6e4226",
        isIced,
        foodKind,
        foodName,
        totalPrice,
      },
      replyEn: `Awesome choice! One ${itemsLabel} (${totalPrice}). I'll head to the bar and bring that right out to your table!${wifiAddon}`,
      replyVi: `Chọn chuẩn lắm! 1 ${itemsLabel} (${totalPrice}). Mình vào quầy lấy rồi bưng ngay ra bàn cho bạn nhé!`,
    };
  }

  if (wantsCheck) {
    return {
      kind: "info",
      replyEn:
        "Of course! I'll bring your check right over—you can tap your card or pay cash anytime. No rush at all!",
      replyVi:
        "Dạ được ngay! Mình mang hóa đơn ra liền — bạn quẹt thẻ hay trả tiền mặt lúc nào cũng được, cứ thong thả nhé!",
    };
  }

  if (wantsRecommend) {
    return {
      kind: "info",
      replyEn:
        "Our Iced Matcha Latte and Caramel Macchiato are super popular today—and they pair amazingly with a warm Butter Croissant or Chocolate Cake! Would you like to try one?",
      replyVi:
        "Hôm nay Iced Matcha Latte và Caramel Macchiato bán chạy lắm — ăn kèm bánh sừng bò bơ nóng hoặc bánh kem dâu sô-cô-la thì siêu hợp! Bạn muốn thử không?",
    };
  }

  if (wantsWifi) {
    return {
      kind: "info",
      replyEn:
        "Sure thing! Connect to StarbucksGuest—the password is coffee2026. Let me know if you'd like any coffee or pastries while you work!",
      replyVi:
        "Dạ được chứ! Bạn vào mạng StarbucksGuest, mật khẩu là coffee2026 nhé. Cần gọi nước hay bánh lúc làm việc cứ bảo mình!",
    };
  }

  if (wantsWaterOnly) {
    return {
      kind: "info",
      replyEn:
        "Right away! I'll bring a fresh glass of iced water and extra napkins over to your table.",
      replyVi:
        "Có ngay ạ! Mình lấy một ly nước lọc đá mát và thêm khăn giấy ra bàn cho bạn ngay nhé.",
    };
  }

  return {
    kind: "info",
    replyEn:
      "Sounds good! You can pick any drink (like an Iced Matcha Latte, Caramel Macchiato, or Cold Brew) and any pastry (Butter Croissant, Chocolate Cake, or Turkey Sandwich)—just tell me what you'd like!",
    replyVi:
      "Nghe ổn đó! Bạn có thể chọn bất kỳ đồ uống nào (Matcha Latte, Caramel Macchiato, Cold Brew…) và bánh (Croissant, Chocolate Cake, Sandwich…) — cứ chọn hoặc nói tiếng Anh với mình nhé!",
  };
}
