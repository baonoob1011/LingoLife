export type ObjectVocabEntry = {
  id: string;
  word: string;
  ipa: string;
  partOfSpeech: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  expression: string;
  related: string[];
};

export type VocabStage = "encountered" | "practiced" | "mastered";

export type AmbientLine = {
  speaker: string;
  gender: "male" | "female";
  en: string;
  vi: string;
};

export type AmbientScene = {
  id: string;
  spotLabel: string;
  pos: [number, number];
  lines: AmbientLine[];
};

export const CAFE_OBJECT_VOCAB: Record<string, ObjectVocabEntry> = {
  "espresso-machine": {
    id: "espresso-machine",
    word: "Espresso Machine",
    ipa: "/ɛˈsprɛsoʊ məˈʃiːn/",
    partOfSpeech: "Noun",
    meaningVi: "Máy pha cà phê espresso",
    exampleEn: "The barista pulls a fresh shot on the espresso machine.",
    exampleVi: "Nhân viên pha chế chiết một shot cà phê mới bằng máy espresso.",
    expression: "pull a shot of espresso",
    related: ["coffee grinder", "steamed milk", "portafilter", "foam"],
  },
  "pastry-case": {
    id: "pastry-case",
    word: "Pastry Display Case",
    ipa: "/ˈpeɪstri dɪˈspleɪ keɪs/",
    partOfSpeech: "Noun",
    meaningVi: "Tủ kính trưng bày bánh ngọt",
    exampleEn: "Could I also get a croissant from the pastry display case?",
    exampleVi: "Cho mình thêm một cái bánh sừng bò trong tủ kính bánh nhé?",
    expression: "warm it up for you",
    related: ["croissant", "muffin", "scone", "bakery"],
  },
  "pos-terminal": {
    id: "pos-terminal",
    word: "POS Terminal",
    ipa: "/ˌpiː.oʊˈɛs ˈtɜːrmɪnəl/",
    partOfSpeech: "Noun",
    meaningVi: "Máy tính tiền / điểm thanh toán (Point of Sale)",
    exampleEn: "Just tap your card right here on the POS terminal.",
    exampleVi: "Bạn chỉ cần chạm thẻ ngay trên máy tính tiền này nhé.",
    expression: "tap to pay",
    related: ["cash register", "receipt", "card reader", "tip screen"],
  },
  "menu-board": {
    id: "menu-board",
    word: "Menu Board",
    ipa: "/ˈmɛnjuː bɔːrd/",
    partOfSpeech: "Noun",
    meaningVi: "Bảng thực đơn treo tường",
    exampleEn: "Take a look at the menu board for our seasonal drinks.",
    exampleVi: "Bạn xem trên bảng thực đơn các món đồ uống theo mùa nhé.",
    expression: "seasonal special",
    related: ["price tag", "drink size", "daily special", "add-on"],
  },
  "coffee-shelves": {
    id: "coffee-shelves",
    word: "Coffee Beans & Syrups",
    ipa: "/ˈkɔːfi biːnz ənd ˈsɪrəps/",
    partOfSpeech: "Noun phrase",
    meaningVi: "Hạt cà phê rang và các loại si-rô tạo vị",
    exampleEn: "Can I add a pump of vanilla syrup to my iced latte?",
    exampleVi: "Cho mình thêm một nhấn si-rô vani vào ly latte đá được không?",
    expression: "a pump of vanilla syrup",
    related: ["dark roast", "single origin", "caramel", "hazelnut"],
  },
  "takeaway-cups": {
    id: "takeaway-cups",
    word: "Takeaway Cup & Sleeve",
    ipa: "/ˈteɪkəweɪ kʌp ənd sliːv/",
    partOfSpeech: "Noun phrase",
    meaningVi: "Ly mang đi và đai giấy chống nóng",
    exampleEn:
      "I grabbed a cardboard sleeve so the hot cup won't burn my hand.",
    exampleVi: "Mình lấy thêm đai giấy để ly nóng không làm bỏng tay.",
    expression: "to-go cup",
    related: ["cup lid", "cardboard sleeve", "reusable tumbler", "carrier"],
  },
  chalkboard: {
    id: "chalkboard",
    word: "Today's Specials Board",
    ipa: "/təˈdeɪz ˈspɛʃəlz bɔːrd/",
    partOfSpeech: "Noun phrase",
    meaningVi: "Bảng phấn món đặc biệt trong ngày",
    exampleEn: "Today's special on the chalkboard is an iced oat latte.",
    exampleVi: "Món đặc biệt hôm nay trên bảng phấn là latte sữa yến mạch đá.",
    expression: "house favorite",
    related: ["featured drink", "freshly roasted", "Wi-Fi password"],
  },
  "condiment-station": {
    id: "condiment-station",
    word: "Condiment Station",
    ipa: "/ˈkɑːndɪmənt ˈsteɪʃən/",
    partOfSpeech: "Noun",
    meaningVi: "Quầy tự phục vụ gia vị, ống hút và khăn giấy",
    exampleEn:
      "Straws, napkins, and sugar packets are at the condiment station.",
    exampleVi: "Ống hút, khăn giấy và đường gói đều ở quầy tự phục vụ nhé.",
    expression: "help yourself to...",
    related: ["napkin", "straw", "stirrer", "sugar packet", "oat milk"],
  },
  "trash-can": {
    id: "trash-can",
    word: "Trash & Recycling Bin",
    ipa: "/træʃ ənd riːˈsaɪklɪŋ bɪn/",
    partOfSpeech: "Noun phrase",
    meaningVi: "Thùng rác thường và thùng rác tái chế",
    exampleEn:
      "Please toss your empty cup in the recycling bin before leaving.",
    exampleVi: "Vui lòng bỏ ly rỗng vào thùng tái chế trước khi rời quán nhé.",
    expression: "toss it in the trash",
    related: ["compost", "recycle", "lid", "clear your table"],
  },
  "lounge-sofa": {
    id: "lounge-sofa",
    word: "Lounge Sofa",
    ipa: "/laʊndʒ ˈsoʊfə/",
    partOfSpeech: "Noun",
    meaningVi: "Ghế sofa thư giãn",
    exampleEn: "Let's grab the lounge sofa by the window and relax.",
    exampleVi: "Mình ra ngồi ghế sofa gần cửa sổ thư giãn đi.",
    expression: "grab a seat",
    related: ["cozy corner", "throw pillow", "floor lamp", "seating area"],
  },
  "laptop-desk": {
    id: "laptop-desk",
    word: "Work Table & Laptop",
    ipa: "/wɜːrk ˈteɪbəl ənd ˈlæptɑːp/",
    partOfSpeech: "Noun phrase",
    meaningVi: "Bàn làm việc và máy tính xách tay",
    exampleEn: "Do you have a power outlet near the work tables?",
    exampleVi: "Quán có ổ cắm điện gần khu bàn làm việc không ạ?",
    expression: "work remotely from a café",
    related: ["free Wi-Fi", "power outlet", "charger", "study spot"],
  },
  "restroom-sign": {
    id: "restroom-sign",
    word: "Restroom",
    ipa: "/ˈrɛstruːm/",
    partOfSpeech: "Noun",
    meaningVi: "Nhà vệ sinh (cách nói lịch sự phổ biến tại Mỹ)",
    exampleEn: "Excuse me, where is the restroom? Does it need a code?",
    exampleVi: "Cho mình hỏi nhà vệ sinh ở đâu ạ? Có cần mật khẩu cửa không?",
    expression: "restroom code",
    related: ["washroom", "guests only", "hallway", "in the back"],
  },
  "staff-only": {
    id: "staff-only",
    word: "Employees Only",
    ipa: "/ɪmˈplɔɪ.iːz ˈoʊnli/",
    partOfSpeech: "Sign / Phrase",
    meaningVi: "Khu vực chỉ dành cho nhân viên",
    exampleEn: "That door says 'Employees Only', so customers can't enter.",
    exampleVi: "Cửa đó ghi 'Chỉ dành cho nhân viên' nên khách không được vào.",
    expression: "authorized staff only",
    related: ["break room", "storage area", "shift", "manager"],
  },
  "pickup-counter": {
    id: "pickup-counter",
    word: "Pickup Counter",
    ipa: "/ˈpɪkʌp ˈkaʊntər/",
    partOfSpeech: "Noun",
    meaningVi: "Quầy nhận đồ uống sau khi pha xong",
    exampleEn: "Listen for your name at the pickup counter.",
    exampleVi: "Bạn lắng nghe tên mình được gọi ở quầy nhận đồ nhé.",
    expression: "pick up your order",
    related: ["order here", "waiting line", "name on the cup", "ready"],
  },
};

export const AMBIENT_SCENES: AmbientScene[] = [
  {
    id: "pickup-callout",
    spotLabel: "Pickup Counter",
    pos: [-0.8, -7.8],
    lines: [
      {
        speaker: "Leo (Barista)",
        gender: "male",
        en: "Iced caramel latte for Sarah! Right here at the pickup counter.",
        vi: "Latte caramel đá của Sarah đây! Ngay tại quầy nhận đồ nhé.",
      },
      {
        speaker: "Sarah (Customer)",
        gender: "female",
        en: "Oh, that's mine! Thank you so much.",
        vi: "Ồ, của mình đó! Cảm ơn bạn nhiều nhé.",
      },
    ],
  },
  {
    id: "wifi-smalltalk",
    spotLabel: "Work Table",
    pos: [-4.3, -8.1],
    lines: [
      {
        speaker: "Alex (Guest)",
        gender: "male",
        en: "This iced oat latte is really good. What's the Wi-Fi password?",
        vi: "Ly latte sữa yến mạch đá này ngon thật. Mật khẩu Wi-Fi là gì nhỉ?",
      },
      {
        speaker: "Maya (Friend)",
        gender: "female",
        en: "It's right on the chalkboard next to the counter.",
        vi: "Ghi ngay trên bảng phấn cạnh quầy đó bạn.",
      },
    ],
  },
  {
    id: "seat-check",
    spotLabel: "Reading Table",
    pos: [4.5, -5.1],
    lines: [
      {
        speaker: "Guest",
        gender: "female",
        en: "Excuse me, is anyone sitting here?",
        vi: "Xin lỗi, có ai ngồi chỗ này chưa ạ?",
      },
      {
        speaker: "Reader",
        gender: "male",
        en: "Nope, go right ahead! It's all yours.",
        vi: "Chưa đâu, bạn cứ ngồi tự nhiên nhé!",
      },
    ],
  },
  {
    id: "condiment-ask",
    spotLabel: "Condiment Station",
    pos: [5.4, -3.8],
    lines: [
      {
        speaker: "Customer",
        gender: "female",
        en: "Could you pass me a napkin, please?",
        vi: "Bạn lấy giúp mình một tờ khăn giấy được không?",
      },
      {
        speaker: "Guest",
        gender: "male",
        en: "Sure thing, here you go!",
        vi: "Được chứ, gửi bạn nè!",
      },
    ],
  },
];

export const CAFE_MASTERY_CHANGED_EVENT = "lingolife:cafe-mastery-changed";
export const CAFE_AI_ACTIVITY_EVENT = "lingolife:cafe-ai-activity";

const VOCAB_STAGE_KEY = "lingolife.cafe.vocabStages.v1";
const STAGE_RANK: Record<VocabStage, number> = {
  encountered: 1,
  practiced: 2,
  mastered: 3,
};

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Precompiled whole-word vocabulary matchers (built once at module load). */
const COMPILED_VOCAB_MATCHERS = Object.values(CAFE_OBJECT_VOCAB).map(
  (entry) => ({
    id: entry.id,
    word: entry.word,
    patterns: [entry.word, entry.expression, ...entry.related]
      .map((p) => p.trim().toLowerCase())
      .filter((p) => p.length >= 4)
      .map((p) => new RegExp(`\\b${escapeRegExp(p)}\\b`, "i")),
  }),
);

export function loadVocabStages(): Record<string, VocabStage> {
  try {
    const raw = window.localStorage.getItem(VOCAB_STAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, VocabStage> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (v === "encountered" || v === "practiced" || v === "mastered") {
        clean[k] = v;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function persistVocabStages(next: Record<string, VocabStage>) {
  try {
    window.localStorage.setItem(VOCAB_STAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(CAFE_MASTERY_CHANGED_EVENT));
  } catch {
    // ignore storage errors
  }
}

export function markVocabStage(
  id: string,
  stage: VocabStage,
): Record<string, VocabStage> {
  const current = loadVocabStages();
  const prev = current[id];
  if (prev && STAGE_RANK[prev] >= STAGE_RANK[stage]) return current;
  const next = { ...current, [id]: stage };
  persistVocabStages(next);
  return next;
}

/**
 * Promotes matching cafe object vocabulary entries to `mastered` in a single
 * batched localStorage write when the learner uses whole vocabulary words/phrases
 * in real spoken/typed NPC dialogue.
 */
export function promoteSpokenVocabToMastered(
  utterance: string,
  extraMatchedTerms: string[] = [],
): string[] {
  const normalized = [utterance, ...extraMatchedTerms]
    .join(" ")
    .toLowerCase()
    .trim();
  if (!normalized) return [];

  const stages = loadVocabStages();
  let changed = false;
  const promoted: string[] = [];

  for (const matcher of COMPILED_VOCAB_MATCHERS) {
    if (matcher.patterns.some((rx) => rx.test(normalized))) {
      if (stages[matcher.id] !== "mastered") {
        stages[matcher.id] = "mastered";
        changed = true;
        promoted.push(matcher.word);
      }
    }
  }
  if (changed) {
    persistVocabStages(stages);
  }
  return promoted;
}
