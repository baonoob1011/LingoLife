export type Lesson = [string, RegExp, string, RegExp, string];

export type KeyPhrase = {
  en: string;
  vi: string;
};

export type IdeaOption = {
  labelVi: string;
  labelEn: string;
  sentence: string;
  pronunciation?: string;
};

export type CoffeeStep = {
  goalEn: string;
  goalVi: string;
  promptEn: string;
  promptVi: string;
  cultureTip?: string;
  expect: RegExp;
  frame: string;
  keywords: string[];
  ideas: IdeaOption[];
  naturalExample: string;
  hints: string[];
  nudgeEn: string;
  nudgeVi: string;
  phrases: KeyPhrase[];
};

export type CoffeeScenario = {
  id: string;
  title: string;
  level: string;
  missionEn: string;
  missionVi: string;
  steps: CoffeeStep[];
  closingEn: string;
  closingVi: string;
};

export type CafeGuideStep = {
  step: string;
  titleVi: string;
  baristaSays: string;
  youCanSay: string;
};

export const cafeShopGuide: CafeGuideStep[] = [
  {
    step: "1",
    titleVi: "Chào & Gọi món",
    baristaSays: "What can I get you today?",
    youCanSay: "Could I have an iced latte, please?",
  },
  {
    step: "2",
    titleVi: "Size · Nóng/Đá · Sữa",
    baristaSays: "What size? Hot or iced?",
    youCanSay: "Medium, iced with oat milk, please.",
  },
  {
    step: "3",
    titleVi: "Tại quán hay Mang đi",
    baristaSays: "For here or to go?",
    youCanSay: "To go, please. / For here, thanks.",
  },
  {
    step: "4",
    titleVi: "Thanh toán & Nhận đồ",
    baristaSays: "That'll be $4. Cash or card?",
    youCanSay: "Card, please. Thank you!",
  },
];

export const baristaPersona = {
  name: "Leo",
  role: "Barista",
  gender: "male" as const,
};

export const coffeeMenu = [
  { name: "Latte", price: "$4" },
  { name: "Mocha", price: "$5" },
  { name: "Tea", price: "$3" },
];

const POLITE_PATTERN =
  /\b(please|could|would|can i|i'd like|i would|i'll|thanks|thank you|sorry|actually|excuse me|sounds|works)\b/i;

export function evaluateNaturalness(reply: string) {
  const words = reply.trim().split(/\s+/).filter(Boolean);
  const natural = words.length >= 4 || POLITE_PATTERN.test(reply);
  return { natural, xp: natural ? 15 : 10 };
}

export type CafeProgress = {
  completed: string[];
  savedPhrases: KeyPhrase[];
};

const STORAGE_KEY = "lingolife.cafe.progress.v1";

export function loadCafeProgress(): CafeProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { completed: [], savedPhrases: [] };
    const parsed = JSON.parse(raw) as Partial<CafeProgress>;
    return {
      completed: Array.isArray(parsed.completed)
        ? parsed.completed.filter((x): x is string => typeof x === "string")
        : [],
      savedPhrases: Array.isArray(parsed.savedPhrases)
        ? parsed.savedPhrases.filter(
            (x): x is KeyPhrase =>
              typeof x?.en === "string" && typeof x?.vi === "string",
          )
        : [],
    };
  } catch {
    return { completed: [], savedPhrases: [] };
  }
}

export function saveCafeProgress(progress: CafeProgress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage quota or private-mode errors
  }
}

export function cafeGreeting(time: string) {
  const lower = time.toLowerCase();
  if (lower.includes("morning")) {
    return {
      en: "Good morning! Welcome to Starbucks! What can I get started for you?",
      vi: "Chào buổi sáng! Chào mừng tới Starbucks! Mình có thể pha gì cho bạn?",
    };
  }
  if (lower.includes("noon") || lower.includes("afternoon")) {
    return {
      en: "Good afternoon! Welcome to Starbucks! What can I get started for you?",
      vi: "Chào buổi chiều! Chào mừng đến Starbucks! Bạn muốn dùng gì hôm nay?",
    };
  }
  return {
    en: "Good evening! Welcome to Starbucks! What can I get started for you?",
    vi: "Chào buổi tối! Chào mừng tới Starbucks! Bạn muốn gọi đồ uống gì?",
  };
}

export const coffeeScenarios: CoffeeScenario[] = [
  {
    id: "order-drink",
    title: "Order a drink · A1",
    level: "A1",
    missionEn: "Order a drink from the menu and say for here or to go.",
    missionVi: "Gọi một món trong menu và nói dùng tại quán hay mang đi.",
    steps: [
      {
        goalEn: "Order a drink politely",
        goalVi: "Gọi một món đồ uống lịch sự",
        promptEn: "Hi there! What would you like to drink today?",
        promptVi: "Chào bạn! Hôm nay bạn muốn uống gì?",
        cultureTip:
          "Ở quán cafe nước ngoài, dùng 'Could I have...' hoặc 'I'd like...' nghe tự nhiên và lịch sự hơn 'I want...'.",
        expect: /\b(latte|mocha|tea|coffee)\b/i,
        frame: "Could I have a [ ___ ], please?",
        keywords: ["latte", "mocha", "tea", "coffee"],
        ideas: [
          {
            labelVi: "☕ Gọi Latte ($4)",
            labelEn: "Order a Latte",
            sentence: "Could I have a latte, please?",
          },
          {
            labelVi: "🍫 Gọi Mocha ($5)",
            labelEn: "Order a Mocha",
            sentence: "I'd like a mocha, please.",
          },
          {
            labelVi: "🍵 Gọi Trà ($3)",
            labelEn: "Order Tea",
            sentence: "Can I get a cup of tea, please?",
          },
        ],
        naturalExample: "Could I have a latte, please?",
        hints: [
          "Could I have a latte, please?",
          "I'd like a mocha, please.",
          "Can I get a cup of tea?",
        ],
        nudgeEn: "Name a drink: latte, mocha, tea, or coffee.",
        nudgeVi: "Hãy nhắc tên món: latte, mocha, tea hoặc coffee.",
        phrases: [
          { en: "What would you like?", vi: "Bạn muốn dùng gì?" },
          { en: "Could I have...", vi: "Cho mình gọi... (lịch sự)" },
        ],
      },
      {
        goalEn: "Say for here or to go",
        goalVi: "Báo uống tại quán hay mang đi",
        promptEn: "Got it! Would you like that for here or to go?",
        promptVi: "Mình nghe rõ rồi! Bạn dùng tại quán hay mang đi?",
        cultureTip:
          "Barista hỏi 'For here or to go?' để chọn ly sứ (uống tại quán) hay ly giấy mang đi.",
        expect: /\b(here|takeaway|to go|take out)\b/i,
        frame: "I'll have it [ ___ ], thanks.",
        keywords: ["for here", "to go", "takeaway"],
        ideas: [
          {
            labelVi: "🥡 Mang đi",
            labelEn: "Take it to go",
            sentence: "To go, please. Thank you!",
          },
          {
            labelVi: "🪑 Uống tại quán",
            labelEn: "Drink here",
            sentence: "For here, please. Thanks!",
          },
        ],
        naturalExample: "To go, please. Thank you!",
        hints: ["To go, please.", "For here, thanks.", "I'll have it to go."],
        nudgeEn: "Say 'for here' or 'to go' (takeaway).",
        nudgeVi: "Hãy nói dùng tại quán ('for here') hay mang đi ('to go').",
        phrases: [
          { en: "for here or to go", vi: "uống tại quán hay mang đi" },
          { en: "pickup counter", vi: "quầy nhận đồ uống" },
        ],
      },
    ],
    closingEn: "Great! Your drink will be ready at the pickup counter.",
    closingVi: "Tuyệt vời! Đồ uống sẽ để sẵn ở quầy nhận đồ (pickup counter).",
  },
  {
    id: "full-visit",
    title: "Full Café Visit (4 steps) · A2",
    level: "A2",
    missionEn:
      "Complete a real café visit: order, customize, choose dine-in/to-go, and pay.",
    missionVi:
      "Đi trọn 4 bước thực tế: gọi món, chọn size/nóng-đá, tại quán/mang đi và thanh toán.",
    steps: [
      {
        goalEn: "1. Order your drink",
        goalVi: "1. Gọi đồ uống bạn thích",
        promptEn: "Welcome in! What can I get started for you today?",
        promptVi: "Chào mừng vào quán! Hôm nay mình làm món gì cho bạn đây?",
        cultureTip:
          "'What can I get started for you?' là câu mở đầu cực phổ biến của barista Mỹ.",
        expect: /\b(latte|mocha|tea|coffee)\b/i,
        frame: "Hi! Can I get a [ ___ ], please?",
        keywords: ["latte", "mocha", "tea", "coffee"],
        ideas: [
          {
            labelVi: "☕ Gọi Latte",
            labelEn: "Get a Latte",
            sentence: "Hi! Can I get a latte, please?",
          },
          {
            labelVi: "🍫 Gọi Mocha",
            labelEn: "Get a Mocha",
            sentence: "Hi! I'd like a mocha, please.",
          },
          {
            labelVi: "🍵 Gọi Trà",
            labelEn: "Get a Tea",
            sentence: "Hello! Could I have a tea, please?",
          },
        ],
        naturalExample: "Hi! Can I get a latte, please?",
        hints: [
          "Hi! Can I get a latte, please?",
          "I'd like a mocha, please.",
          "Could I have a tea, please?",
        ],
        nudgeEn: "Pick a drink from the menu: latte, mocha, tea, or coffee.",
        nudgeVi: "Hãy chọn 1 món trong menu: latte, mocha, tea hoặc coffee.",
        phrases: [
          {
            en: "What can I get started?",
            vi: "Mình bắt đầu làm món gì cho bạn?",
          },
        ],
      },
      {
        goalEn: "2. Choose size & hot or iced",
        goalVi: "2. Chọn size và nóng hay đá",
        promptEn: "Sure thing! What size, and would you like it hot or iced?",
        promptVi: "Được ngay! Bạn lấy size nào, và uống nóng hay đá?",
        cultureTip:
          "Bạn có thể gộp gọn: 'A medium iced, please' (Size vừa, đá nhé) — rất tự nhiên!",
        expect: /\b(small|medium|large|hot|iced|cold)\b/i,
        frame: "A [ ___ ] [ ___ ], please.",
        keywords: ["medium", "large", "small", "iced", "hot"],
        ideas: [
          {
            labelVi: "🧊 Size vừa, uống đá",
            labelEn: "Medium iced",
            sentence: "A medium iced, please.",
          },
          {
            labelVi: "🔥 Size lớn, uống nóng",
            labelEn: "Large hot",
            sentence: "A large hot one, please.",
          },
          {
            labelVi: "☕ Size nhỏ, uống nóng",
            labelEn: "Small hot",
            sentence: "Just a small hot, thanks.",
          },
        ],
        naturalExample: "A medium iced, please.",
        hints: [
          "A medium iced, please.",
          "Large and hot, please.",
          "Small iced, thanks.",
        ],
        nudgeEn: "Mention a size (small/medium/large) or hot/iced.",
        nudgeVi: "Hãy nói size (small/medium/large) hoặc nóng/đá (hot/iced).",
        phrases: [{ en: "Sure thing!", vi: "Được ngay thôi!" }],
      },
      {
        goalEn: "3. For here or to go",
        goalVi: "3. Chọn uống tại quán hay mang đi",
        promptEn: "Awesome. Is that for here or to go?",
        promptVi: "Tuyệt. Bạn dùng tại quán hay mang đi?",
        expect: /\b(here|to go|takeaway|take out)\b/i,
        frame: "[ ___ ], please!",
        keywords: ["for here", "to go", "takeaway"],
        ideas: [
          {
            labelVi: "🥡 Mang đi",
            labelEn: "To go",
            sentence: "To go, please.",
          },
          {
            labelVi: "🪑 Ngồi lại quán",
            labelEn: "For here",
            sentence: "For here, please. I'll grab a seat.",
          },
        ],
        naturalExample: "To go, please!",
        hints: ["To go, please.", "For here, thanks."],
        nudgeEn: "Say 'for here' or 'to go'.",
        nudgeVi: "Hãy chọn uống tại quán ('for here') hay mang đi ('to go').",
        phrases: [{ en: "grab a seat", vi: "tìm một chỗ ngồi" }],
      },
      {
        goalEn: "4. Pay by cash or card",
        goalVi: "4. Chọn thanh toán tiền mặt hoặc thẻ",
        promptEn: "Your total is $4. Will you be paying with cash or card?",
        promptVi: "Tổng của bạn là 4 đô. Bạn thanh toán tiền mặt hay thẻ?",
        cultureTip:
          "Khi trả thẻ chỉ cần nói 'Card, please' hoặc 'I'll tap my card' (Mình quẹt thẻ).",
        expect: /\b(cash|card|credit|debit|tap|apple|pay)\b/i,
        frame: "I'll pay by [ ___ ], please. Thank you!",
        keywords: ["card", "cash", "tap"],
        ideas: [
          {
            labelVi: "💳 Quẹt thẻ",
            labelEn: "Pay by card",
            sentence: "By card, please. Thank you!",
          },
          {
            labelVi: "💵 Trả tiền mặt",
            labelEn: "Pay with cash",
            sentence: "With cash, please. Here you go!",
          },
        ],
        naturalExample: "By card, please. Thank you!",
        hints: ["By card, please.", "Cash, thank you!"],
        nudgeEn: "Say whether you're paying with cash or card.",
        nudgeVi: "Hãy nói bạn trả tiền mặt ('cash') hay thẻ ('card').",
        phrases: [{ en: "Here you go", vi: "Gửi bạn nè (khi đưa tiền/đồ)" }],
      },
    ],
    closingEn:
      "All paid! Thanks so much—your drink will be up at the pickup counter.",
    closingVi:
      "Thanh toán xong! Cảm ơn bạn nhiều — đồ uống sẽ ra ở quầy nhận đồ nhé.",
  },
  {
    id: "sold-out",
    title: "Sold out · B1",
    level: "B1",
    missionEn: "Oat milk is out. Pick another milk and choose hot or iced.",
    missionVi: "Quán hết sữa yến mạch. Chọn loại sữa khác và nóng hay đá.",
    steps: [
      {
        goalEn: "Choose a substitute milk",
        goalVi: "Chọn loại sữa thay thế",
        promptEn: "Sorry, we're out of oat milk. What else would work?",
        promptVi: "Xin lỗi, quán hết sữa yến mạch rồi. Bạn đổi sữa khác nhé?",
        cultureTip:
          "'What else would work?' = 'Loại khác nào dùng thay được?' — cách hỏi cực tự nhiên khi quán hết món.",
        expect: /\b(almond|soy|regular|skim|whole|dairy)\b/i,
        frame: "Could I have [ ___ ] milk instead, please?",
        keywords: ["almond", "soy", "regular", "whole"],
        ideas: [
          {
            labelVi: "🌰 Đổi sữa hạnh nhân",
            labelEn: "Switch to almond milk",
            sentence: "Almond milk works for me, thanks!",
          },
          {
            labelVi: "🌱 Đổi sữa đậu nành",
            labelEn: "Switch to soy milk",
            sentence: "Could I have soy milk instead, please?",
          },
          {
            labelVi: "🥛 Dùng sữa tươi thường",
            labelEn: "Use regular milk",
            sentence: "Regular milk is fine, thank you.",
          },
        ],
        naturalExample: "Almond milk works for me, thanks!",
        hints: [
          "Almond milk is fine, thanks.",
          "Could I have soy milk instead?",
          "Regular milk works for me.",
        ],
        nudgeEn: "Pick almond, soy, regular, or whole milk.",
        nudgeVi: "Hãy chọn almond (hạnh nhân), soy (đậu nành) hoặc regular.",
        phrases: [
          { en: "be out of", vi: "hết hàng / không còn" },
          { en: "What else would work?", vi: "Món/loại khác nào được không?" },
        ],
      },
      {
        goalEn: "Choose hot or iced",
        goalVi: "Chọn nhiệt độ nóng hay đá",
        promptEn: "No problem. Any preference for the temperature?",
        promptVi: "Không vấn đề gì. Bạn muốn uống nóng hay đá?",
        expect: /\b(hot|iced|cold|warm)\b/i,
        frame: "I'd love it [ ___ ], please.",
        keywords: ["iced", "hot", "warm", "cold"],
        ideas: [
          {
            labelVi: "🧊 Uống đá cho mát",
            labelEn: "Make it iced",
            sentence: "Iced would be great, please.",
          },
          {
            labelVi: "🔥 Uống nóng cho ấm",
            labelEn: "Make it hot",
            sentence: "Hot, please. Thank you!",
          },
        ],
        naturalExample: "Iced would be great, please.",
        hints: [
          "Iced, please.",
          "Hot would be great.",
          "Make it cold, thanks.",
        ],
        nudgeEn: "Say whether you'd like it hot, warm, iced, or cold.",
        nudgeVi: "Hãy nói rõ bạn muốn nóng ('hot') hay đá ('iced'/'cold').",
        phrases: [
          { en: "Any preference?", vi: "Bạn có ưu tiên/thích kiểu nào không?" },
          { en: "Thanks for being flexible", vi: "Cảm ơn bạn đã thông cảm" },
        ],
      },
    ],
    closingEn: "Thanks for being flexible. I'll make it right now!",
    closingVi: "Cảm ơn bạn đã thông cảm. Mình làm ngay đây!",
  },
  {
    id: "correct-mistake",
    title: "Correct a mistake · A2",
    level: "A2",
    missionEn: "Leo heard tea, not latte. Politely correct him and pick size.",
    missionVi: "Leo nghe nhầm thành trà. Hãy đính chính là latte và chọn size.",
    steps: [
      {
        goalEn: "Politely correct to a latte",
        goalVi: "Lịch sự đính chính thành latte",
        promptEn: "One tea, right?",
        promptVi: "Một ly trà đúng không bạn?",
        cultureTip:
          "Bắt đầu bằng 'Actually...' hoặc 'Sorry...' giúp câu đính chính nhẹ nhàng, không gay gắt.",
        expect: /\b(latte)\b/i,
        frame: "Actually, I asked for a [ ___ ], please.",
        keywords: ["latte"],
        ideas: [
          {
            labelVi: "🙋 Đính chính lịch sự",
            labelEn: "Politely correct",
            sentence: "Actually, I asked for a latte, please.",
          },
          {
            labelVi: "😊 Nhắc nhẹ muốn Latte",
            labelEn: "Gently clarify",
            sentence: "Sorry, I'd like a latte instead.",
          },
        ],
        naturalExample: "Actually, I'd like a latte instead, please.",
        hints: [
          "Actually, I asked for a latte.",
          "Sorry, I'd like a latte instead.",
          "No, a latte please.",
        ],
        nudgeEn: "Politely tell Leo you wanted a latte.",
        nudgeVi: "Hãy đính chính rằng bạn muốn gọi 'latte'.",
        phrases: [
          {
            en: "Actually, I asked for...",
            vi: "Thật ra mình gọi... (sửa khéo)",
          },
        ],
      },
      {
        goalEn: "Pick a drink size",
        goalVi: "Chọn kích cỡ đồ uống",
        promptEn: "Sorry about that! What size would you like?",
        promptVi: "Xin lỗi bạn nhé! Bạn muốn chọn size nào?",
        expect: /\b(small|medium|large)\b/i,
        frame: "A [ ___ ] one, please.",
        keywords: ["small", "medium", "large"],
        ideas: [
          {
            labelVi: "🥤 Size vừa (Medium)",
            labelEn: "Medium size",
            sentence: "A medium latte, please. Thanks!",
          },
          {
            labelVi: "🥤 Size lớn (Large)",
            labelEn: "Large size",
            sentence: "A large one, please!",
          },
          {
            labelVi: "🥤 Size nhỏ (Small)",
            labelEn: "Small size",
            sentence: "Small is fine, thanks.",
          },
        ],
        naturalExample: "A medium latte, please. Thanks!",
        hints: ["Medium, please.", "A large latte, thanks.", "Small is fine."],
        nudgeEn: "Choose a size: small, medium, or large.",
        nudgeVi: "Hãy chọn size: small (nhỏ), medium (vừa) hoặc large (lớn).",
        phrases: [{ en: "coming right up", vi: "có ngay lập tức" }],
      },
    ],
    closingEn: "Got it. One latte in your size coming right up!",
    closingVi: "Rõ rồi. Có ngay một ly latte đúng size của bạn!",
  },
  {
    id: "wrong-drink",
    title: "Wrong drink · B2",
    level: "B2",
    missionEn: "You got the wrong drink. Explain the mix-up & ask for a fix.",
    missionVi: "Bạn nhận nhầm món. Giải thích sự nhầm lẫn và nêu cách xử lý.",
    steps: [
      {
        goalEn: "Explain the order mix-up",
        goalVi: "Giải thích sự nhầm lẫn đồ uống",
        promptEn: "Hey, is something wrong with your drink?",
        promptVi: "Chào bạn, đồ uống của bạn có vấn đề gì sao?",
        expect: /\b(wrong|ordered|mistake|mix.up|asked for)\b/i,
        frame: "I think there was a [ ___ ]—I ordered a latte.",
        keywords: ["mix-up", "mistake", "wrong drink"],
        ideas: [
          {
            labelVi: "🔄 Báo có sự nhầm lẫn",
            labelEn: "Explain mix-up",
            sentence: "I think there was a mix-up—I ordered a latte.",
          },
          {
            labelVi: "☕ Báo nhận sai món",
            labelEn: "Wrong drink",
            sentence: "Sorry, I think this is the wrong drink.",
          },
        ],
        naturalExample: "I think there was a mix-up. I ordered a latte.",
        hints: [
          "I think there was a mix-up. I ordered a latte.",
          "Sorry, this is the wrong drink.",
          "There's a mistake—I asked for a mocha.",
        ],
        nudgeEn: "Explain that it's the wrong drink or there was a mix-up.",
        nudgeVi: "Hãy nói có nhầm lẫn ('wrong drink', 'mistake', 'mix-up').",
        phrases: [
          { en: "a mix-up", vi: "sự nhầm lẫn (tự nhiên hơn 'mistake')" },
        ],
      },
      {
        goalEn: "State how you want it resolved",
        goalVi: "Nêu cách xử lý mong muốn",
        promptEn: "I'm so sorry! How can I make this right?",
        promptVi: "Mình xin lỗi nhé! Mình có thể khắc phục giúp bạn thế nào?",
        expect: /\b(remake|replace|another|refund|exchange)\b/i,
        frame: "Could you [ ___ ] it for me, please?",
        keywords: ["remake", "replace", "exchange", "refund"],
        ideas: [
          {
            labelVi: "☕ Nhờ pha lại ly mới",
            labelEn: "Ask for a remake",
            sentence: "Could you remake it for me, please?",
          },
          {
            labelVi: "💸 Xin hoàn tiền",
            labelEn: "Ask for refund",
            sentence: "Could I get a refund instead, please?",
          },
        ],
        naturalExample: "Could you remake it for me, please? Thanks!",
        hints: [
          "Could you remake it, please?",
          "Could I exchange it for a latte?",
          "A refund would be great, thanks.",
        ],
        nudgeEn: "Ask to remake, replace, exchange, or refund the drink.",
        nudgeVi: "Đề nghị làm lại ('remake'), đổi ('exchange') hay 'refund'.",
        phrases: [
          { en: "make this right", vi: "khắc phục / đền bù cho ổn thỏa" },
          { en: "take care of that", vi: "xử lý việc đó ngay" },
        ],
      },
    ],
    closingEn: "I'll take care of that right away. Sorry for the mix-up!",
    closingVi: "Mình xử lý ngay lập tức. Rất xin lỗi vì sự nhầm lẫn này!",
  },
  {
    id: "change-order",
    title: "Change your order · B1",
    level: "B1",
    missionEn: "You changed your mind. Ask to switch and pick another drink.",
    missionVi: "Bạn đổi ý trước khi pha. Xin đổi đơn và chọn món mới.",
    steps: [
      {
        goalEn: "Ask to change your order",
        goalVi: "Xin đổi lại món đã gọi",
        promptEn: "Your order hasn't started yet. Want to change it?",
        promptVi: "Đơn của bạn chưa gửi vào pha. Bạn có muốn đổi món không?",
        expect: /\b(change|switch|instead|actually)\b/i,
        frame: "Yes, could I [ ___ ] my order, please?",
        keywords: ["change", "switch", "actually", "instead"],
        ideas: [
          {
            labelVi: "🔀 Xin đổi món",
            labelEn: "Switch order",
            sentence: "Yes, could I switch my order, please?",
          },
          {
            labelVi: "💭 Đổi sang món khác",
            labelEn: "Get something else",
            sentence: "Actually, could I get something else instead?",
          },
        ],
        naturalExample: "Yes, could I switch my order, please?",
        hints: [
          "Yes, could I change my order?",
          "Actually, I'd like to switch.",
          "Can I get something else instead?",
        ],
        nudgeEn: "Use words like 'change', 'switch', 'actually', or 'instead'.",
        nudgeVi: "Dùng từ như 'change', 'switch', 'instead' để xin đổi.",
        phrases: [{ en: "switch my order", vi: "đổi món đã đặt" }],
      },
      {
        goalEn: "Pick the new drink",
        goalVi: "Chọn món đồ uống mới",
        promptEn: "Sure thing! What should I put down for you?",
        promptVi: "Được chứ! Mình ghi món gì cho bạn đây?",
        expect: /\b(tea|latte|coffee|mocha)\b/i,
        frame: "I'll have a [ ___ ] instead, thanks.",
        keywords: ["mocha", "latte", "tea", "coffee"],
        ideas: [
          {
            labelVi: "🍫 Đổi sang Mocha",
            labelEn: "Switch to Mocha",
            sentence: "I'll have a mocha instead, thank you!",
          },
          {
            labelVi: "🍵 Đổi sang Trà",
            labelEn: "Switch to Tea",
            sentence: "Could you put down a tea for me?",
          },
        ],
        naturalExample: "I'll have a mocha instead, thank you!",
        hints: [
          "I'll have a mocha instead.",
          "Please put down a tea for me.",
          "A latte, please.",
        ],
        nudgeEn: "Pick your new drink: latte, mocha, tea, or coffee.",
        nudgeVi: "Hãy nêu tên đồ uống mới: latte, mocha, tea hoặc coffee.",
        phrases: [{ en: "put down for you", vi: "ghi món vào đơn cho bạn" }],
      },
    ],
    closingEn: "Thanks, I've updated your order!",
    closingVi: "Cảm ơn bạn, mình đã cập nhật lại đơn rồi!",
  },
  {
    id: "stay-on-budget",
    title: "Stay on budget · B1",
    level: "B1",
    missionEn: "Total is $5, but you have $3. Ask for something cheaper.",
    missionVi: "Tổng là $5 nhưng bạn chỉ có $3. Hãy hỏi món rẻ hơn và chốt.",
    steps: [
      {
        goalEn: "Explain your $3 budget",
        goalVi: "Báo ngân sách 3 đô và hỏi món rẻ hơn",
        promptEn: "Your total comes to five dollars.",
        promptVi: "Tổng của bạn hết 5 đô nhé.",
        expect: /\b(less|cheaper|afford|budget|three|only)\b/i,
        frame: "I only have $3—do you have anything [ ___ ]?",
        keywords: ["cheaper", "less", "budget", "three"],
        ideas: [
          {
            labelVi: "💰 Báo chỉ có $3",
            labelEn: "Only have $3",
            sentence:
              "I only have three dollars. Do you have anything cheaper?",
          },
          {
            labelVi: "🏷️ Hỏi món dưới $5",
            labelEn: "Something less",
            sentence: "Is there anything for less than five dollars?",
          },
        ],
        naturalExample:
          "I only have three dollars. Do you have anything cheaper?",
        hints: [
          "I only have three dollars. Do you have anything cheaper?",
          "Is there something for less than five dollars?",
          "I'm on a tight budget—anything for three dollars?",
        ],
        nudgeEn: "Mention your $3 budget or ask for something cheaper.",
        nudgeVi: "Nói bạn chỉ có 3 đô ('only three') hoặc hỏi món 'cheaper'.",
        phrases: [
          { en: "comes to $5", vi: "tổng cộng hết 5 đô" },
          { en: "on a tight budget", vi: "ngân sách hạn hẹp" },
        ],
      },
      {
        goalEn: "Accept tea or cancel politely",
        goalVi: "Chốt đổi sang trà hoặc hủy lịch sự",
        promptEn: "Tea is three dollars. Want that or should I cancel?",
        promptVi: "Trà giá 3 đô. Bạn lấy trà hay để mình hủy đơn?",
        expect: /\b(tea|cancel|yes|no|please)\b/i,
        frame: "Yes, I'll take the [ ___ ], please.",
        keywords: ["tea", "cancel", "yes"],
        ideas: [
          {
            labelVi: "🍵 Chốt lấy Trà ($3)",
            labelEn: "Take the tea",
            sentence: "Tea sounds great, I'll take that please!",
          },
          {
            labelVi: "🙅 Hủy đơn lịch sự",
            labelEn: "Cancel politely",
            sentence: "Please cancel it, thanks anyway!",
          },
        ],
        naturalExample: "Tea sounds great, I'll take that please!",
        hints: [
          "Yes, I'll take the tea, please.",
          "Tea sounds great, thanks.",
          "Please cancel it, thanks anyway.",
        ],
        nudgeEn: "Choose tea or let Leo know if you want to cancel.",
        nudgeVi: "Hãy chọn trà ('tea'/'yes') hoặc báo hủy ('cancel').",
        phrases: [{ en: "We're all set", vi: "Xong xuôi hết rồi" }],
      },
    ],
    closingEn: "Thanks for letting me know. We're all set!",
    closingVi: "Cảm ơn bạn đã báo nhé. Xong xuôi rồi!",
  },
  {
    id: "declined-card",
    title: "Declined card · B2",
    level: "B2",
    missionEn: "Card declined. Offer another payment and answer about receipt.",
    missionVi: "Thẻ bị từ chối. Đề xuất cách trả khác và trả lời lấy hóa đơn.",
    steps: [
      {
        goalEn: "Suggest cash or another card",
        goalVi: "Đề nghị trả tiền mặt hoặc thẻ khác",
        promptEn: "The card didn't go through. How would you like to pay?",
        promptVi: "Ơ, thẻ không thanh toán được rồi. Bạn muốn trả thế nào?",
        expect: /\b(try|cash|another|different)\b/i,
        frame: "Let me pay with [ ___ ] instead, please.",
        keywords: ["cash", "another card", "different card"],
        ideas: [
          {
            labelVi: "💵 Đổi sang tiền mặt",
            labelEn: "Pay with cash",
            sentence: "Let me pay with cash instead, please.",
          },
          {
            labelVi: "💳 Thử thẻ khác",
            labelEn: "Try another card",
            sentence: "Could I try another card, please?",
          },
        ],
        naturalExample: "Let me pay with cash instead, please.",
        hints: [
          "Let me pay with cash instead.",
          "Can I try another card?",
          "Let's try a different card, please.",
        ],
        nudgeEn: "Offer to pay in cash or try another / different card.",
        nudgeVi: "Đề nghị trả tiền mặt ('cash') hoặc thử thẻ khác ('another').",
        phrases: [
          { en: "didn't go through", vi: "thanh toán không qua / bị lỗi" },
        ],
      },
      {
        goalEn: "Answer about a receipt",
        goalVi: "Trả lời có lấy hóa đơn không",
        promptEn: "That worked! Would you like a receipt?",
        promptVi: "Thanh toán thành công rồi! Bạn có lấy hóa đơn không?",
        expect: /\b(yes|no|please|thanks)\b/i,
        frame: "[ ___ ], thank you!",
        keywords: ["Yes, please", "No thanks"],
        ideas: [
          {
            labelVi: "🧾 Có, lấy hóa đơn",
            labelEn: "Yes, receipt",
            sentence: "Yes, please. Thank you!",
          },
          {
            labelVi: "👌 Không cần đâu",
            labelEn: "No receipt",
            sentence: "No thanks, I'm all good!",
          },
        ],
        naturalExample: "No thanks, I'm all good!",
        hints: ["Yes, please.", "No thanks, I'm good."],
        nudgeEn: "Answer yes or no about the receipt.",
        nudgeVi: "Hãy trả lời có ('yes, please') hoặc không ('no, thanks').",
        phrases: [{ en: "I'm good", vi: "Mình ổn rồi / không cần đâu" }],
      },
    ],
    closingEn: "You're all set. Have a wonderful day!",
    closingVi: "Xong rồi nhé. Chúc bạn một ngày tuyệt vời!",
  },
  {
    id: "refund",
    title: "Refund · C1",
    level: "C1",
    missionEn: "You were charged twice. Explain the error & pick refund type.",
    missionVi: "Bạn bị trừ tiền 2 lần. Giải thích lỗi và chọn cách hoàn tiền.",
    steps: [
      {
        goalEn: "Explain the duplicate charge",
        goalVi: "Giải thích lỗi bị trừ tiền 2 lần",
        promptEn: "Could you explain the reason for requesting a refund?",
        promptVi: "Bạn có thể giải thích lý do yêu cầu hoàn tiền không?",
        expect: /\b(charged|twice|incorrect|wrong|duplicate|error)\b/i,
        frame: "I was [ ___ ] for the same drink.",
        keywords: ["charged twice", "duplicate charge", "billing error"],
        ideas: [
          {
            labelVi: "⚠️ Báo bị tính 2 lần",
            labelEn: "Charged twice",
            sentence: "I was charged twice for the same drink.",
          },
          {
            labelVi: "🧾 Báo lỗi trùng giao dịch",
            labelEn: "Duplicate charge",
            sentence: "There's a duplicate charge on my card.",
          },
        ],
        naturalExample: "I was charged twice for the same drink.",
        hints: [
          "I was charged twice for the same drink.",
          "There's a duplicate charge on my card.",
          "The amount charged was incorrect.",
        ],
        nudgeEn: "Mention being charged twice or a duplicate billing error.",
        nudgeVi: "Nêu lý do bị trừ 2 lần ('charged twice', 'duplicate').",
        phrases: [
          { en: "duplicate charge", vi: "khoản trừ tiền bị trùng lặp" },
        ],
      },
      {
        goalEn: "Choose card refund or store credit",
        goalVi: "Chọn hoàn về thẻ hoặc tín dụng quán",
        promptEn: "Original card or store credit—which would you prefer?",
        promptVi: "Hoàn về thẻ cũ hay tín dụng quán — bạn chọn cách nào?",
        expect: /\b(card|credit|original)\b/i,
        frame: "Back to the [ ___ ], please.",
        keywords: ["original card", "store credit"],
        ideas: [
          {
            labelVi: "💳 Hoàn về thẻ ban đầu",
            labelEn: "Original card",
            sentence: "Back to the original card, please.",
          },
          {
            labelVi: "🎟️ Nhận tín dụng tại quán",
            labelEn: "Store credit",
            sentence: "Store credit works fine for me, thanks.",
          },
        ],
        naturalExample: "Back to the original card, please.",
        hints: [
          "Back to the original card, please.",
          "Store credit works fine for me.",
        ],
        nudgeEn: "Choose either the original card or store credit.",
        nudgeVi: "Chọn hoàn về thẻ ('original card') hay 'store credit'.",
        phrases: [
          { en: "store credit", vi: "số dư/tín dụng dùng lại tại quán" },
        ],
      },
    ],
    closingEn: "Thanks for your patience. I'll pass that to the manager.",
    closingVi: "Cảm ơn bạn đã kiên nhẫn. Mình sẽ chuyển quản lý xử lý ngay.",
  },
  {
    id: "clarification",
    title: "Clarification · A2",
    level: "A2",
    missionEn: "Ask what 'half-caf' means, then decide if you want to try it.",
    missionVi: "Hỏi nghĩa của 'half-caf', rồi quyết định có muốn thử không.",
    steps: [
      {
        goalEn: "Ask what 'half-caf' means",
        goalVi: "Hỏi ý nghĩa từ 'half-caf'",
        promptEn: "Would you like that half-caf?",
        promptVi: "Bạn có muốn pha kiểu half-caf không?",
        expect: /\b(mean|explain|what is|what's)\b/i,
        frame: "Sorry, what does [ ___ ] mean?",
        keywords: ["half-caf", "that"],
        ideas: [
          {
            labelVi: "❓ Hỏi 'half-caf' nghĩa là gì",
            labelEn: "Ask meaning",
            sentence: "Sorry, what does half-caf mean?",
          },
          {
            labelVi: "💬 Nhờ giải thích giúp",
            labelEn: "Ask to explain",
            sentence: "Could you explain what half-caf is?",
          },
        ],
        naturalExample: "Sorry, what does half-caf mean?",
        hints: [
          "Sorry, what does half-caf mean?",
          "What's half-caf?",
          "Could you explain that?",
        ],
        nudgeEn: "Ask what 'half-caf' means (e.g., 'What does that mean?').",
        nudgeVi: "Hỏi nghĩa của từ đó ('What does that mean?').",
        phrases: [{ en: "half-caf", vi: "nửa cà phê thường, nửa khử caffein" }],
      },
      {
        goalEn: "Decide to try it or go regular",
        goalVi: "Quyết định thử hay uống thường",
        promptEn: "It's half regular, half decaf. Want to give it a try?",
        promptVi: "Nửa cà phê thường, nửa decaf. Bạn có muốn thử không?",
        expect: /\b(yes|no|please|sure|regular)\b/i,
        frame: "[ ___ ], I'll try it!",
        keywords: ["Sure", "Yes, please", "Just regular"],
        ideas: [
          {
            labelVi: "👍 Đồng ý uống thử",
            labelEn: "Give it a try",
            sentence: "Sure, I'd love to give it a try!",
          },
          {
            labelVi: "☕ Thôi lấy loại thường",
            labelEn: "Stick with regular",
            sentence: "No thanks, just regular coffee please.",
          },
        ],
        naturalExample: "Sure, I'd love to give it a try!",
        hints: [
          "Sure, I'll try it!",
          "No thanks, just regular coffee.",
          "Yes, please.",
        ],
        nudgeEn: "Tell Leo whether you'd like to try it or stick with regular.",
        nudgeVi: "Trả lời có muốn thử ('yes'/'sure') hay thường ('regular').",
        phrases: [{ en: "give it a try", vi: "thử xem sao" }],
      },
    ],
    closingEn: "Great, thanks for asking!",
    closingVi: "Tuyệt, cảm ơn bạn đã hỏi nhé!",
  },
  {
    id: "slow-down",
    title: "Ask to slow down · A1",
    level: "A1",
    missionEn: "Leo spoke fast. Ask him to slow down, then answer him.",
    missionVi: "Leo nói hơi nhanh. Nhờ anh ấy nói chậm lại rồi trả lời.",
    steps: [
      {
        goalEn: "Ask Leo to slow down or repeat",
        goalVi: "Nhờ nói chậm lại hoặc nhắc lại",
        promptEn: "Iced or hot, here or to go?",
        promptVi: "Đá hay nóng, tại quán hay mang đi?",
        expect: /\b(slow|slower|slowly|repeat|again)\b/i,
        frame: "Could you speak a bit [ ___ ], please?",
        keywords: ["slower", "slowly", "repeat that"],
        ideas: [
          {
            labelVi: "🐢 Nhờ nói chậm lại chút",
            labelEn: "Speak slower",
            sentence: "Could you speak a bit slower, please?",
          },
          {
            labelVi: "🔁 Nhờ nhắc lại câu vừa rồi",
            labelEn: "Repeat that",
            sentence: "Sorry, could you repeat that, please?",
          },
        ],
        naturalExample: "Could you speak a bit slower, please?",
        hints: [
          "Could you speak a bit slower, please?",
          "Sorry, could you repeat that?",
          "Can you say that again slowly?",
        ],
        nudgeEn: "Ask Leo to speak slower, slowly, or repeat that again.",
        nudgeVi: "Nhờ nói chậm lại ('slowly'/'slower') hay lặp lại ('repeat').",
        phrases: [{ en: "speak a bit slower", vi: "nói chậm lại một chút" }],
      },
      {
        goalEn: "Answer hot or cold",
        goalVi: "Trả lời uống nóng hay lạnh",
        promptEn: "Of course! Sorry about that. Hot or cold?",
        promptVi: "Tất nhiên rồi! Xin lỗi bạn nhé. Bạn uống nóng hay lạnh?",
        expect: /\b(hot|cold|iced)\b/i,
        frame: "I'd like it [ ___ ], please.",
        keywords: ["hot", "iced", "cold"],
        ideas: [
          {
            labelVi: "🧊 Uống đá",
            labelEn: "Iced",
            sentence: "I'd like it iced, please. Thank you!",
          },
          {
            labelVi: "🔥 Uống nóng",
            labelEn: "Hot",
            sentence: "Hot, please. Thank you!",
          },
        ],
        naturalExample: "I'd like it iced, please. Thank you!",
        hints: ["Hot, please.", "Cold, thank you.", "Iced, please."],
        nudgeEn: "Answer with hot, cold, or iced.",
        nudgeVi: "Hãy chọn nóng ('hot') hoặc lạnh/đá ('cold'/'iced').",
        phrases: [{ en: "right away", vi: "ngay lập tức" }],
      },
    ],
    closingEn: "Thank you! I'll make that for you right away.",
    closingVi: "Cảm ơn bạn! Mình pha ngay cho bạn đây.",
  },
];
