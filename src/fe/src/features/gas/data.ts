export type GasVocabEntry = {
  id: string;
  word: string;
  ipa: string;
  pos: string;
  meaningVi: string;
  exampleEn: string;
  exampleVi: string;
  expression: string;
  related: string[];
};

export const GAS_VOCAB: Record<string, GasVocabEntry> = {
  "gas-cylinder-12kg": {
    id: "gas-cylinder-12kg",
    word: "12kg gas cylinder",
    ipa: "/twelv ˈkɪləɡræm ɡæs ˈsɪlɪndər/",
    pos: "noun phrase",
    meaningVi: "Bình gas gia đình 12kg",
    exampleEn: "I'd like to exchange an empty 12kg gas cylinder, please.",
    exampleVi: "Cho mình đổi một bình gas gia đình 12kg rỗng nhé.",
    expression: "exchange a 12kg gas cylinder",
    related: ["LPG tank", "refill", "full cylinder"],
  },
  "gas-cylinder-45kg": {
    id: "gas-cylinder-45kg",
    word: "commercial gas cylinder",
    ipa: "/kəˈmɜːrʃəl ɡæs ˈsɪlɪndər/",
    pos: "noun phrase",
    meaningVi: "Bình gas công nghiệp 45kg (dùng cho quán ăn)",
    exampleEn: "Sunny Diner ordered two 45kg commercial gas cylinders.",
    exampleVi: "Quán Sunny Diner vừa đặt hai bình gas công nghiệp 45kg.",
    expression: "commercial kitchen cylinder",
    related: ["heavy tank", "hand truck", "bulk order"],
  },
  "portable-gas-canister": {
    id: "portable-gas-canister",
    word: "portable gas canister",
    ipa: "/ˈpɔːrtəbl ɡæs ˈkænɪstər/",
    pos: "noun phrase",
    meaningVi: "Bình gas mini du lịch / bếp nhỏ",
    exampleEn: "Can I pick up a portable gas canister for my table stove?",
    exampleVi: "Mình mua một bình gas mini cho bếp nhỏ để bàn được không?",
    expression: "a pack of portable gas canisters",
    related: ["butane", "portable stove", "camping"],
  },
  "empty-tank-rack": {
    id: "empty-tank-rack",
    word: "empty tank",
    ipa: "/ˈempti tæŋk/",
    pos: "noun phrase",
    meaningVi: "Vỏ bình gas rỗng (để đổi bình đầy)",
    exampleEn: "Bring back your empty tank so you don't pay the deposit.",
    exampleVi: "Mang vỏ bình rỗng ra đổi để khỏi tốn tiền cọc vỏ nhé.",
    expression: "return an empty tank",
    related: ["exchange", "deposit", "refill"],
  },
  "safety-seal": {
    id: "safety-seal",
    word: "safety seal",
    ipa: "/ˈseɪfti siːl/",
    pos: "noun phrase",
    meaningVi: "Tem niêm phong an toàn trên van bình",
    exampleEn: "Always check that the safety seal is intact before accepting.",
    exampleVi:
      "Luôn kiểm tra tem niêm phong còn nguyên vẹn trước khi nhận bình.",
    expression: "the safety seal is intact",
    related: ["tamper-proof", "sealed", "valve"],
  },
  "weight-scale": {
    id: "weight-scale",
    word: "digital weight scale",
    ipa: "/ˈdɪdʒɪtl weɪt skeɪl/",
    pos: "noun phrase",
    meaningVi: "Cân điện tử kiểm tra trọng lượng bình gas",
    exampleEn: "Could you put the cylinder on the weight scale to check?",
    exampleVi:
      "Bạn đặt bình lên cân kiểm tra trọng lượng giúp mình được không?",
    expression: "right on weight",
    related: ["kilogram", "tare weight", "full weight"],
  },
  "gas-regulator": {
    id: "gas-regulator",
    word: "gas regulator",
    ipa: "/ɡæs ˈreɡjʊleɪtər/",
    pos: "noun phrase",
    meaningVi: "Van điều áp gas (ổn định áp suất an toàn)",
    exampleEn: "A good gas regulator keeps the stove flame steady and safe.",
    exampleVi: "Van điều áp tốt giúp ngọn lửa bếp ổn định và an toàn.",
    expression: "attach the regulator tightly",
    related: ["pressure gauge", "valve", "gas hose"],
  },
  "gas-hose": {
    id: "gas-hose",
    word: "reinforced gas hose",
    ipa: "/ˌriːɪnˈfɔːrst ɡæs hoʊz/",
    pos: "noun phrase",
    meaningVi: "Dây dẫn gas chịu lực chống rò rỉ",
    exampleEn: "My old gas hose looks worn out, so I'd like a new one.",
    exampleVi: "Dây dẫn gas cũ của mình hơi mòn rồi, cho mình mua dây mới.",
    expression: "replace a worn-out gas hose",
    related: ["hose clamp", "leak check", "regulator"],
  },
  "cylinder-valve": {
    id: "cylinder-valve",
    word: "cylinder valve",
    ipa: "/ˈsɪlɪndər vælv/",
    pos: "noun phrase",
    meaningVi: "Van khóa đầu bình gas",
    exampleEn: "Turn off the cylinder valve right away if you smell gas.",
    exampleVi: "Khóa van đầu bình gas ngay lập tức nếu bạn ngửi thấy mùi gas.",
    expression: "shut off / turn off the valve",
    related: ["safety seal", "knob", "gas leak"],
  },
  "portable-stove": {
    id: "portable-stove",
    word: "portable gas stove",
    ipa: "/ˈpɔːrtəbl ɡæs stoʊv/",
    pos: "noun phrase",
    meaningVi: "Bếp gas mini di động",
    exampleEn: "This portable gas stove uses small butane canisters.",
    exampleVi: "Chiếc bếp gas mini này dùng các bình gas nhỏ.",
    expression: "burner & ignition switch",
    related: ["portable gas canister", "flame", "cookware"],
  },
  "gas-leak-detector": {
    id: "gas-leak-detector",
    word: "gas leak detector",
    ipa: "/ɡæs liːk dɪˈtektər/",
    pos: "noun phrase",
    meaningVi: "Thiết bị cảm biến báo rò rỉ gas",
    exampleEn: "A gas leak detector sounds an alarm if gas builds up.",
    exampleVi: "Đầu báo rò rỉ gas sẽ hú còi cảnh báo nếu có khí gas tích tụ.",
    expression: "sound an alarm",
    related: ["gas leak", "ventilation", "safety"],
  },
  "fire-extinguisher": {
    id: "fire-extinguisher",
    word: "fire extinguisher",
    ipa: "/ˈfaɪər ɪkˈstɪŋɡwɪʃər/",
    pos: "noun phrase",
    meaningVi: "Bình chữa cháy",
    exampleEn: "Keep a fire extinguisher near the storage area for safety.",
    exampleVi: "Luôn để bình chữa cháy gần khu kho để đảm bảo an toàn.",
    expression: "flammable · no smoking",
    related: ["emergency", "safety guide", "hazard"],
  },
  "delivery-motorbike": {
    id: "delivery-motorbike",
    word: "delivery motorbike",
    ipa: "/dɪˈlɪvəri ˈmoʊtərbaɪk/",
    pos: "noun phrase",
    meaningVi: "Xe máy giao bình gas",
    exampleEn: "Ba Do loads the 12kg tank onto the delivery motorbike.",
    exampleVi: "Bá Dơ chất bình 12kg lên chiếc xe máy giao hàng.",
    expression: "load onto the delivery motorbike",
    related: ["rear cargo rack", "rider", "express delivery"],
  },
  "rear-cargo-rack": {
    id: "rear-cargo-rack",
    word: "rear cargo rack",
    ipa: "/rɪr ˈkɑːrɡoʊ ræk/",
    pos: "noun phrase",
    meaningVi: "Giá sắt chở hàng phía sau yên xe máy",
    exampleEn: "Place the cylinder upright on the rear cargo rack.",
    exampleVi: "Đặt bình gas thẳng đứng trên giá chở hàng phía sau xe.",
    expression: "secure on the back rack",
    related: ["bungee straps", "delivery motorbike", "upright"],
  },
  "bungee-straps": {
    id: "bungee-straps",
    word: "bungee straps",
    ipa: "/ˈbʌndʒi stræps/",
    pos: "noun plural",
    meaningVi: "Dây chằng co giãn buộc chặt hàng trên xe máy",
    exampleEn: "Strap the cylinder down tightly with bungee straps.",
    exampleVi: "Buộc chặt bình gas xuống giá xe bằng dây chằng.",
    expression: "strap it down tightly",
    related: ["all secured", "fasten", "rear cargo rack"],
  },
  "hand-truck": {
    id: "hand-truck",
    word: "cylinder hand truck",
    ipa: "/ˈsɪlɪndər hænd trʌk/",
    pos: "noun phrase",
    meaningVi: "Xe đẩy tay chuyên chở bình gas nặng (45kg)",
    exampleEn: "We always move 45kg tanks with a steel hand truck.",
    exampleVi: "Chúng tôi luôn di chuyển bình 45kg bằng xe đẩy thép.",
    expression: "wheel it out on a hand truck",
    related: ["heavy cylinder", "warehouse", "safe lifting"],
  },
  "delivery-board": {
    id: "delivery-board",
    word: "delivery schedule",
    ipa: "/dɪˈlɪvəri ˈskedʒuːl/",
    pos: "noun phrase",
    meaningVi: "Bảng lịch giao hàng",
    exampleEn: "Your address is next on our afternoon delivery schedule.",
    exampleVi: "Địa chỉ nhà bạn là đơn tiếp theo trong lịch giao buổi chiều.",
    expression: "delivery time slot",
    related: ["dispatch", "address", "on the way"],
  },
  "deposit-receipt": {
    id: "deposit-receipt",
    word: "deposit receipt",
    ipa: "/dɪˈpɒzɪt rɪˈsiːt/",
    pos: "noun phrase",
    meaningVi: "Biên lai tiền cọc vỏ bình & hóa đơn mua hàng",
    exampleEn: "Keep your deposit receipt to get your $27 back later.",
    exampleVi:
      "Giữ biên lai tiền cọc để sau này nhận lại $27 tiền vỏ bình nhé.",
    expression: "refundable cylinder deposit",
    related: ["invoice", "refund", "payment"],
  },
};

export type GasAmbientLine = {
  id: string;
  zone: string;
  pos: [number, number];
  level: string;
  speakerA: string;
  genderA: "male" | "female";
  enA: string;
  viA: string;
  speakerB: string;
  genderB: "male" | "female";
  enB: string;
  viB: string;
  keyExpr: string;
};

export const GAS_AMBIENT_DIALOGUES: GasAmbientLine[] = [
  {
    id: "amb-exchange",
    zone: "Counter",
    pos: [0, -7.2],
    level: "A1–A2",
    speakerA: "Customer",
    genderA: "female",
    enA: "Hi, I need a 12kg gas cylinder exchange delivered to Maple House.",
    viA: "Chào bạn, mình cần đổi 1 bình gas 12kg giao tới Maple House.",
    speakerB: "Alex Miller",
    genderB: "male",
    enB: "Sure thing! Standard delivery or express in 30 minutes?",
    viB: "Được ngay! Bạn chọn giao thường hay giao gấp 30 phút ạ?",
    keyExpr: "exchange · delivered to",
  },
  {
    id: "amb-scale",
    zone: "Storage & Scale",
    pos: [2.4, -5.8],
    level: "A2",
    speakerA: "Customer",
    genderA: "male",
    enA: "Could you check the weight and safety seal before loading it?",
    viA: "Bạn kiểm tra cân nặng với tem niêm phong trước khi chất lên xe nhé?",
    speakerB: "Bá Dơ",
    genderB: "male",
    enB: "Of course—the safety seal is intact and it's right on weight.",
    viB: "Tất nhiên rồi—tem niêm phong còn nguyên và cân đủ ký chuẩn luôn.",
    keyExpr: "safety seal is intact · right on weight",
  },
  {
    id: "amb-bike",
    zone: "Delivery Motorbike Bay",
    pos: [3.65, -2.25],
    level: "A2–B1",
    speakerA: "Alex Miller",
    genderA: "male",
    enA: "Hey Ba Do, strap that cylinder tightly onto the back rack!",
    viA: "Bá Dơ ơi, buộc chặt bình gas đó lên giá sau xe máy nhé!",
    speakerB: "Bá Dơ",
    genderB: "male",
    enB: "Got it—all secured! Heading out now, back in twenty minutes.",
    viB: "Rõ—đã cố định chắc chắn! Mình xuất phát đây, 20 phút nữa về.",
    keyExpr: "strap ... tightly · all secured · heading out",
  },
  {
    id: "amb-hose",
    zone: "Accessories Shelf",
    pos: [-4.45, -4.5],
    level: "B1",
    speakerA: "Customer",
    genderA: "female",
    enA: "My gas hose looks a bit worn out. Should I replace it?",
    viA: "Dây gas nhà mình trông hơi cũ mòn rồi. Có nên thay mới không?",
    speakerB: "Alex Miller",
    genderB: "male",
    enB: "Definitely. Replacing the hose and checking the regulator keeps your kitchen safe.",
    viB: "Chắc chắn nên thay. Thay dây mới và kiểm tra van điều áp giúp bếp an toàn hơn nhiều.",
    keyExpr: "worn out · replace the hose",
  },
  {
    id: "amb-leak",
    zone: "Safety Call",
    pos: [0, -8.5],
    level: "B2",
    speakerA: "Caller",
    genderA: "female",
    enA: "Excuse me, I just smelled gas near my stove! What should I do?",
    viA: "Anh ơi, tôi vừa ngửi thấy mùi gas gần bếp! Phải làm sao giờ?",
    speakerB: "Alex Miller",
    genderB: "male",
    enB: "Turn off the valve right away, open the windows, and don't touch any light switches. Our technician is on the way.",
    viB: "Khóa van bình ngay lập tức, mở hết cửa sổ và tuyệt đối không bật công tắc đèn. Kỹ thuật viên đang qua ngay.",
    keyExpr: "turn off the valve · light switches · on the way",
  },
];

export type GasScenario = {
  id: string;
  level: "A1" | "A2" | "B1" | "B2";
  title: string;
  objectiveVi: string;
  npcOpeningEn: string;
  npcOpeningVi: string;
  ideaCards: { en: string; vi: string }[];
  matchPattern: RegExp;
  replyOkEn: string;
  replyOkVi: string;
  replyHintEn: string;
  replyHintVi: string;
  naturalUpgrade: string;
  practicedVocab: string[];
  xp: number;
  autoOrder?: {
    itemId:
      | "gas-mini"
      | "gas-12kg-exchange"
      | "gas-12kg-new"
      | "gas-45kg-exchange"
      | "gas-regulator"
      | "gas-hose";
    quantity: number;
    fulfillment: "pickup" | "delivery-standard" | "delivery-express";
    deliveryAddress: string;
    includeRegulator?: boolean;
    includeHose?: boolean;
  };
};

export const GAS_SCENARIOS: GasScenario[] = [
  {
    id: "cgs-exchange-12kg",
    level: "A1",
    title: "Đổi bình gas 12kg & Giao xe máy",
    objectiveVi: "Nói đổi 1 bình 12kg và yêu cầu giao tới Maple House.",
    npcOpeningEn:
      "Hi! Welcome to Station Gas Bá Dơ. Would you like to exchange a 12kg cylinder today?",
    npcOpeningVi:
      "Chào bạn! Chào mừng đến Station Gas Bá Dơ. Hôm nay bạn muốn đổi bình gas 12kg phải không?",
    ideaCards: [
      {
        en: "Yes, I'd like to exchange one 12kg gas cylinder and deliver it to Maple House, please.",
        vi: "Vâng, cho mình đổi 1 bình gas 12kg và giao tới Maple House nhé.",
      },
      {
        en: "Can I get a 12kg cylinder exchange delivered to Maple House?",
        vi: "Mình đổi 1 bình 12kg giao về Maple House được không?",
      },
    ],
    matchPattern:
      /^(?=.*(12|exchange|cylinder|tank|gas))(?=.*(maple|deliver|house|home)).*$/i,
    replyOkEn:
      "Got it—one 12kg exchange for $18 plus $2 standard delivery ($20 total). Ba Do is loading it onto the motorbike right now!",
    replyOkVi:
      "Rõ rồi—đổi 1 bình 12kg giá $18 cộng $2 giao thường (tổng $20). Bá Dơ đang rinh bình lên xe máy giao ngay đây!",
    replyHintEn:
      "Could you tell me the cylinder size (12kg) and where we should deliver it, like Maple House?",
    replyHintVi:
      "Bạn nói rõ giúp mình cỡ bình (12kg) và địa chỉ giao (VD: Maple House) nhé?",
    naturalUpgrade:
      'Cách nói tự nhiên: "Could I get a 12kg cylinder exchange delivered to Maple House, please?"',
    practicedVocab: [
      "gas-cylinder-12kg",
      "empty-tank-rack",
      "delivery-motorbike",
    ],
    xp: 35,
    autoOrder: {
      itemId: "gas-12kg-exchange",
      quantity: 1,
      fulfillment: "delivery-standard",
      deliveryAddress: "Maple House",
    },
  },
  {
    id: "cgs-ask-price-mini",
    level: "A1",
    title: "Hỏi giá & Mua bình gas mini mang về",
    objectiveVi: "Hỏi giá hoặc mua 1 bình gas mini cầm tay mang ra ngoài phố.",
    npcOpeningEn:
      "Hello! Looking for a portable gas canister for a small stove today?",
    npcOpeningVi:
      "Chào bạn! Hôm nay bạn tìm mua bình gas mini cho bếp nhỏ phải không?",
    ideaCards: [
      {
        en: "How much is a portable gas canister? I'd like to buy one to take with me.",
        vi: "Bình gas mini bao nhiêu tiền vậy? Cho mình mua 1 bình mang về nhé.",
      },
      {
        en: "Could I get one portable gas canister for pickup, please?",
        vi: "Cho mình mua 1 bình gas mini tự mang về nhé.",
      },
    ],
    matchPattern: /(mini|portable|canister|small|price|how much)/i,
    replyOkEn:
      "A portable gas canister is $3.50. Here you go—it's in your hand so you can carry it right outside!",
    replyOkVi:
      "Bình gas mini giá $3.50. Của bạn đây—bạn cầm sẵn trên tay mang ra phố được luôn nhé!",
    replyHintEn: "Try asking for a portable gas canister (only $3.50 each).",
    replyHintVi:
      "Thử hỏi mua 'portable gas canister' (bình gas mini, $3.50) nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "How much are the portable gas canisters? I\'ll take one."',
    practicedVocab: ["portable-gas-canister", "portable-stove"],
    xp: 25,
    autoOrder: {
      itemId: "gas-mini",
      quantity: 1,
      fulfillment: "pickup",
      deliveryAddress: "",
    },
  },
  {
    id: "cgs-home-delivery-details",
    level: "A2",
    title: "Cung cấp địa chỉ & Khung giờ giao",
    objectiveVi: "Nêu rõ địa chỉ nhận hàng và khung giờ giao mong muốn.",
    npcOpeningEn:
      "Happy to schedule your delivery! What is your address and what time slot works best?",
    npcOpeningVi:
      "Mình xếp lịch giao ngay! Địa chỉ nhà bạn ở đâu và khung giờ nào tiện nhất?",
    ideaCards: [
      {
        en: "Please deliver a 12kg cylinder to Maple House around 3 PM today.",
        vi: "Giao giúp mình 1 bình 12kg tới Maple House khoảng 3 giờ chiều nay nhé.",
      },
      {
        en: "My address is 14 Maple Street, second floor. Any time after 2 PM works.",
        vi: "Địa chỉ mình là số 14 Maple Street, tầng 2. Sau 2 giờ chiều lúc nào cũng tiện.",
      },
    ],
    matchPattern:
      /^(?=.*(address|maple|street|floor|diner|bakery|house))(?=.*(pm|am|hour|afternoon|morning|time|today|soon|now)).*$/i,
    replyOkEn:
      "Awesome, I've put your address and time slot on our Delivery Schedule Board. Ba Do is prepping the bike now!",
    replyOkVi:
      "Tuyệt vời, mình đã ghi địa chỉ và khung giờ lên Bảng Lịch Giao Hàng. Bá Dơ đang chuẩn bị xe ngay!",
    replyHintEn:
      "Please share both your address (e.g., Maple House) and a time slot (e.g., 3 PM).",
    replyHintVi:
      "Bạn nhớ nói cả địa chỉ (VD: Maple House) lẫn khung giờ (VD: 3 PM) nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "Could you schedule delivery to Maple House for this afternoon around 3 PM?"',
    practicedVocab: ["delivery-board", "delivery-motorbike"],
    xp: 35,
    autoOrder: {
      itemId: "gas-12kg-exchange",
      quantity: 1,
      fulfillment: "delivery-standard",
      deliveryAddress: "Maple House (3 PM)",
    },
  },
  {
    id: "cgs-new-cylinder-deposit",
    level: "A2",
    title: "Mua bình mới & Hỏi tiền cọc vỏ bình",
    objectiveVi:
      "Hỏi về bình mới hoàn toàn (không có vỏ đổi) và tiền cọc vỏ bình ($27).",
    npcOpeningEn:
      "Are you exchanging an empty tank today, or do you need a brand-new cylinder?",
    npcOpeningVi:
      "Hôm nay bạn có vỏ bình rỗng để đổi không, hay mua bình mới hoàn toàn?",
    ideaCards: [
      {
        en: "I don't have an empty tank. How much is a new 12kg cylinder with the deposit?",
        vi: "Mình không có vỏ rỗng. Mua bình 12kg mới kèm tiền cọc vỏ là bao nhiêu?",
      },
      {
        en: "I'd like a new 12kg cylinder delivered to Maple House, and is the deposit refundable?",
        vi: "Cho mình mua 1 bình 12kg mới giao tới Maple House, tiền cọc vỏ có được hoàn lại không?",
      },
    ],
    matchPattern: /(new|deposit|refund|don'?t have.*empty|no empty)/i,
    replyOkEn:
      "A new 12kg cylinder is $45 total: $18 for the gas plus a $27 refundable cylinder deposit. Just keep your deposit receipt!",
    replyOkVi:
      "Bình 12kg mới tổng $45: $18 tiền gas cộng $27 tiền cọc vỏ hoàn lại. Bạn giữ biên lai cọc là sau trả vỏ lấy lại đủ $27 nhé!",
    replyHintEn:
      "Ask about buying a 'new cylinder' and how the 'deposit' works.",
    replyHintVi:
      "Thử hỏi về 'new cylinder' (bình mới) và 'deposit' (tiền cọc vỏ) nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "Is the cylinder deposit fully refundable when I return the empty tank?"',
    practicedVocab: ["deposit-receipt", "gas-cylinder-12kg", "empty-tank-rack"],
    xp: 40,
    autoOrder: {
      itemId: "gas-12kg-new",
      quantity: 1,
      fulfillment: "delivery-standard",
      deliveryAddress: "Maple House",
    },
  },
  {
    id: "cgs-accessories-check",
    level: "B1",
    title: "Kiểm tra tem, cân nặng & Mua van/dây gas",
    objectiveVi:
      "Yêu cầu kiểm tra tem niêm phong (safety seal), cân nặng và mua thêm regulator hoặc gas hose.",
    npcOpeningEn:
      "Your 12kg cylinder is ready in storage. Would you like us to check anything or add a regulator or hose?",
    npcOpeningVi:
      "Bình 12kg của bạn sẵn trong kho rồi. Bạn muốn kiểm tra thêm gì hoặc mua kèm van điều áp hay dây gas không?",
    ideaCards: [
      {
        en: "Could you check the safety seal and weight on the scale, and add a new regulator and gas hose?",
        vi: "Bạn kiểm tra tem niêm phong với cân nặng giúp mình, và lấy thêm 1 van điều áp với dây gas mới nhé?",
      },
    ],
    matchPattern:
      /(seal|weight|scale).*(regulator|hose)|(regulator|hose).*(seal|weight|scale)/i,
    replyOkEn:
      "Absolutely! Ba Do is weighing the cylinder right now (26.5 kg, seal intact) and packing a $12 regulator plus $8 hose with your delivery.",
    replyOkVi:
      "Chắc chắn rồi! Bá Dơ đang cân kiểm tra bình (26.5 kg, tem nguyên vẹn) và gói kèm van điều áp $12 với dây gas $8 giao cùng nhé.",
    replyHintEn:
      "Mention checking the 'safety seal' or 'weight' AND adding a 'regulator' or 'gas hose'.",
    replyHintVi:
      "Hãy nhắc cả việc kiểm tra 'safety seal / weight' VÀ mua thêm 'regulator / gas hose' nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "Could you double-check the safety seal and weight, and throw in a reinforced gas hose?"',
    practicedVocab: [
      "safety-seal",
      "weight-scale",
      "gas-regulator",
      "gas-hose",
    ],
    xp: 45,
    autoOrder: {
      itemId: "gas-12kg-exchange",
      quantity: 1,
      fulfillment: "delivery-standard",
      deliveryAddress: "Maple House",
      includeRegulator: true,
      includeHose: true,
    },
  },
  {
    id: "cgs-express-rush",
    level: "B1",
    title: "Hết gas giữa chừng — Đặt giao gấp 30 phút",
    objectiveVi:
      "Nói bị hết gas giữa lúc nấu ăn và yêu cầu giao gấp (express delivery).",
    npcOpeningEn:
      "Hey there! You sound in a hurry—did you run out of gas while cooking?",
    npcOpeningVi:
      "Chào bạn! Nghe có vẻ đang vội—nhà bạn đang nấu ăn bị hết gas à?",
    ideaCards: [
      {
        en: "Yes! I ran out of gas mid-cooking. Could I get express delivery to Maple House right away?",
        vi: "Đúng rồi! Mình đang nấu ăn dở thì hết gas. Giao gấp tới Maple House ngay giúp mình được không?",
      },
    ],
    matchPattern: /(express|rush|urgent|fast|30|ran out|out of gas|hurry)/i,
    replyOkEn:
      "On it! Express delivery is $5 and arrives within 30 minutes. Watch Ba Do strap it onto the motorbike right now!",
    replyOkVi:
      "Có ngay! Phí giao gấp là $5 và tới trong 30 phút. Bạn xem Bá Dơ buộc bình lên xe máy xuất phát ngay kìa!",
    replyHintEn:
      "Try saying you 'ran out of gas' and ask for 'express delivery'.",
    replyHintVi:
      "Thử nói 'ran out of gas' (hết gas) và yêu cầu 'express delivery' (giao gấp).",
    naturalUpgrade:
      'Cách nói tự nhiên: "I completely ran out of gas mid-dinner—can we do express delivery?"',
    practicedVocab: ["delivery-motorbike", "bungee-straps", "rear-cargo-rack"],
    xp: 45,
    autoOrder: {
      itemId: "gas-12kg-exchange",
      quantity: 1,
      fulfillment: "delivery-express",
      deliveryAddress: "Maple House (Express)",
    },
  },
  {
    id: "cgs-commercial-order",
    level: "B1",
    title: "Đặt 2 bình 45kg cho quán ăn (Miễn phí ship)",
    objectiveVi:
      "Đặt đổi 2 bình công nghiệp 45kg cho Sunny Diner để được miễn phí giao thường.",
    npcOpeningEn:
      "Ordering for a restaurant kitchen today? Remember, standard delivery is free on two or more large cylinders!",
    npcOpeningVi:
      "Hôm nay đặt gas cho bếp nhà hàng à? Nhớ là từ 2 bình lớn trở lên được miễn phí giao thường nhé!",
    ideaCards: [
      {
        en: "We need two 45kg commercial gas cylinders exchanged for Sunny Diner with standard delivery.",
        vi: "Bọn mình cần đổi 2 bình gas công nghiệp 45kg giao thường tới Sunny Diner nhé.",
      },
    ],
    matchPattern: /(two|2).*(45|commercial|large|big)/i,
    replyOkEn:
      "Two 45kg commercial exchanges come to $124, and your standard delivery fee is FREE! Ba Do is wheeling them out on the hand truck now.",
    replyOkVi:
      "Đổi 2 bình 45kg hết $124 và bạn được MIỄN PHÍ giao thường! Bá Dơ đang đẩy bình bằng xe đẩy tay ra xe ngay đây.",
    replyHintEn:
      "Ask for 'two 45kg commercial cylinders' to unlock free standard delivery.",
    replyHintVi:
      "Nói rõ đặt 'two 45kg commercial cylinders' để kích hoạt miễn phí giao thường nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "Put us down for two 45kg commercial exchanges to Sunny Diner—that qualifies for free delivery, right?"',
    practicedVocab: ["gas-cylinder-45kg", "hand-truck"],
    xp: 50,
    autoOrder: {
      itemId: "gas-45kg-exchange",
      quantity: 2,
      fulfillment: "delivery-standard",
      deliveryAddress: "Sunny Diner",
    },
  },
  {
    id: "cgs-gas-leak-safety",
    level: "B2",
    title: "Xử lý khẩn cấp nghi ngờ rò rỉ mùi gas",
    objectiveVi:
      "Báo có mùi gas và xác nhận hiểu đủ 3 bước an toàn (khóa van, mở cửa, không bật điện/lửa).",
    npcOpeningEn:
      "Wait—did you say you smelled gas near your stove? Tell me what three safety steps you should take right now while we send a technician!",
    npcOpeningVi:
      "Khoan đã—bạn bảo ngửi thấy mùi gas gần bếp đúng không? Nhắc lại 3 bước an toàn cần làm ngay trong lúc kỹ thuật viên qua nhé!",
    ideaCards: [
      {
        en: "I will turn off the cylinder valve, open all the windows, and not switch on any lights or flames.",
        vi: "Mình sẽ khóa van bình gas, mở hết cửa sổ và không bật bất kỳ công tắc đèn hay lửa nào.",
      },
    ],
    matchPattern:
      /^(?=.*(valve|turn off|shut off))(?=.*(window|open|air))(?=.*(light|spark|flame|switch|electric|smoke)).*$/i,
    replyOkEn:
      "Spot on! You nailed all three safety rules: turn off the valve, open the windows, and zero lights or flames. Stay outside—our technician is heading over immediately.",
    replyOkVi:
      "Quá chuẩn! Bạn nhớ đủ cả 3 nguyên tắc an toàn: khóa van, mở cửa sổ và không bật điện/lửa. Đứng bên ngoài chờ kỹ thuật viên qua kiểm tra ngay nhé.",
    replyHintEn:
      "Include all 3 safety steps in any order: turn off the valve, open the windows, and avoid lights/flames — then our technician will come inspect.",
    replyHintVi:
      "Nhắc đủ 3 bước theo bất kỳ thứ tự nào: khóa van (turn off the valve), mở cửa sổ (open windows), không bật đèn/lửa (no lights/flames) rồi kỹ thuật viên sẽ tới kiểm tra.",
    naturalUpgrade:
      'Cách nói tự nhiên: "First I\'ll shut off the valve, air out the kitchen by opening the windows, and keep away from any electrical switches."',
    practicedVocab: [
      "cylinder-valve",
      "gas-leak-detector",
      "fire-extinguisher",
    ],
    xp: 60,
  },
  {
    id: "cgs-rider-handoff",
    level: "B2",
    title: "Nhập vai Nhân viên giao gas bàn giao cho khách",
    objectiveVi:
      "Đóng vai Bá Dơ chào khách tại cửa, mời kiểm tra tem, nhận lại vỏ rỗng và đưa hóa đơn.",
    npcOpeningEn:
      "(Roleplay: Customer opens the door at Maple House) Oh hi! Is that my 12kg gas cylinder delivery?",
    npcOpeningVi:
      "(Nhập vai: Khách mở cửa tại Maple House) Ồ chào bạn! Đó là bình gas 12kg mình đặt giao phải không?",
    ideaCards: [
      {
        en: "Yes! Here is your sealed 12kg cylinder—please check the safety seal. May I collect your empty tank and give you the receipt?",
        vi: "Vâng! Bình 12kg nguyên tem của bạn đây—mời bạn kiểm tra tem niêm phong. Cho mình xin lại vỏ bình rỗng và gửi bạn hóa đơn nhé?",
      },
    ],
    matchPattern:
      /^(?=.*(seal|check))(?=.*(empty|tank|receipt|collect|here)).*$/i,
    replyOkEn:
      "Awesome—the seal looks intact! Here's my empty tank and $20. Thanks for the fast delivery!",
    replyOkVi:
      "Tuyệt—tem còn nguyên vẹn! Vỏ bình rỗng của mình với $20 đây. Cảm ơn bạn giao nhanh nhé!",
    replyHintEn:
      "Greet the customer, ask them to check the 'safety seal', collect the 'empty tank', and mention the 'receipt'.",
    replyHintVi:
      "Chào khách, mời kiểm tra 'safety seal', xin lại 'empty tank' (vỏ bình rỗng) và trao 'receipt' nhé.",
    naturalUpgrade:
      'Cách nói tự nhiên: "Everything\'s sealed and weighed—feel free to inspect the seal while I grab your empty tank."',
    practicedVocab: ["safety-seal", "empty-tank-rack", "deposit-receipt"],
    xp: 60,
  },
];

export const GAS_PRONUNCIATION_TRAPS = [
  {
    word: "Cylinder",
    ipa: "/ˈsɪlɪndər/",
    tip: "Đọc SI-lin-đơ (không đọc xai-lin-đơ).",
  },
  {
    word: "Regulator",
    ipa: "/ˈreɡjʊleɪtər/",
    tip: "Trọng âm rơi âm tiết 1: RE-giu-lây-tơ.",
  },
  {
    word: "Flammable",
    ipa: "/ˈflæməbl/",
    tip: "Nghĩa là DỄ CHÁY (cảnh báo an toàn).",
  },
  {
    word: "Valve",
    ipa: "/vælv/",
    tip: "Nhớ âm /v/ rõ ở cuối: veo-v.",
  },
  {
    word: "Receipt",
    ipa: "/rɪˈsiːt/",
    tip: "Chữ 'p' hoàn toàn CÂM: ri-XÍT.",
  },
  {
    word: "Leak",
    ipa: "/liːk/",
    tip: "Âm /iː/ kéo dài (phân biệt với lick = liếm).",
  },
];

export const GAS_QUESTS = [
  {
    id: "quest-first-delivery",
    title: "First Delivery (+50 XP)",
    descVi:
      "Chốt 1 đơn giao bình lớn (12kg/45kg), xem Bá Dơ rinh lên xe máy và bước ra cửa kiểm tra xe ngoài phố.",
  },
  {
    id: "quest-safety-inspector",
    title: "Safety Inspector (+60 XP)",
    descVi:
      "Soi đủ 6 vật an toàn (Safety Seal, Scale, Regulator, Hose, Leak Detector, Extinguisher) & hoàn thành kịch bản rò rỉ gas.",
  },
  {
    id: "quest-smart-saver",
    title: "Smart Saver (+45 XP)",
    descVi:
      "Đặt đổi từ 2 bình gas lớn trở lên để kích hoạt miễn phí giao hàng tiêu chuẩn (BR-CGS-04).",
  },
];
