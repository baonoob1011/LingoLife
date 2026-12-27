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
    ipa: "/twelv ËˆkÉªlÉ™É¡rÃ¦m É¡Ã¦s ËˆsÉªlÉªndÉ™r/",
    pos: "noun phrase",
    meaningVi: "BÃ¬nh gas gia Ä‘Ã¬nh 12kg",
    exampleEn: "I'd like to exchange an empty 12kg gas cylinder, please.",
    exampleVi: "Cho mÃ¬nh Ä‘á»•i má»™t bÃ¬nh gas gia Ä‘Ã¬nh 12kg rá»—ng nhÃ©.",
    expression: "exchange a 12kg gas cylinder",
    related: ["LPG tank", "refill", "full cylinder"],
  },
  "gas-cylinder-45kg": {
    id: "gas-cylinder-45kg",
    word: "commercial gas cylinder",
    ipa: "/kÉ™ËˆmÉœËrÊƒÉ™l É¡Ã¦s ËˆsÉªlÉªndÉ™r/",
    pos: "noun phrase",
    meaningVi: "BÃ¬nh gas cÃ´ng nghiá»‡p 45kg (dÃ¹ng cho quÃ¡n Äƒn)",
    exampleEn: "Sunny Diner ordered two 45kg commercial gas cylinders.",
    exampleVi:
      "QuÃ¡n Sunny Diner vá»«a Ä‘áº·t hai bÃ¬nh gas cÃ´ng nghiá»‡p 45kg.",
    expression: "commercial kitchen cylinder",
    related: ["heavy tank", "hand truck", "bulk order"],
  },
  "portable-gas-canister": {
    id: "portable-gas-canister",
    word: "portable gas canister",
    ipa: "/ËˆpÉ”ËrtÉ™bl É¡Ã¦s ËˆkÃ¦nÉªstÉ™r/",
    pos: "noun phrase",
    meaningVi: "BÃ¬nh gas mini du lá»‹ch / báº¿p nhá»",
    exampleEn: "Can I pick up a portable gas canister for my table stove?",
    exampleVi:
      "MÃ¬nh mua má»™t bÃ¬nh gas mini cho báº¿p nhá» Ä‘á»ƒ bÃ n Ä‘Æ°á»£c khÃ´ng?",
    expression: "a pack of portable gas canisters",
    related: ["butane", "portable stove", "camping"],
  },
  "empty-tank-rack": {
    id: "empty-tank-rack",
    word: "empty tank",
    ipa: "/Ëˆempti tÃ¦Å‹k/",
    pos: "noun phrase",
    meaningVi: "Vá» bÃ¬nh gas rá»—ng (Ä‘á»ƒ Ä‘á»•i bÃ¬nh Ä‘áº§y)",
    exampleEn: "Bring back your empty tank so you don't pay the deposit.",
    exampleVi:
      "Mang vá» bÃ¬nh rá»—ng ra Ä‘á»•i Ä‘á»ƒ khá»i tá»‘n tiá»n cá»c vá» nhÃ©.",
    expression: "return an empty tank",
    related: ["exchange", "deposit", "refill"],
  },
  "safety-seal": {
    id: "safety-seal",
    word: "safety seal",
    ipa: "/ËˆseÉªfti siËl/",
    pos: "noun phrase",
    meaningVi: "Tem niÃªm phong an toÃ n trÃªn van bÃ¬nh",
    exampleEn: "Always check that the safety seal is intact before accepting.",
    exampleVi:
      "LuÃ´n kiá»ƒm tra tem niÃªm phong cÃ²n nguyÃªn váº¹n trÆ°á»›c khi nháº­n bÃ¬nh.",
    expression: "the safety seal is intact",
    related: ["tamper-proof", "sealed", "valve"],
  },
  "weight-scale": {
    id: "weight-scale",
    word: "digital weight scale",
    ipa: "/ËˆdÉªdÊ’Éªtl weÉªt skeÉªl/",
    pos: "noun phrase",
    meaningVi: "CÃ¢n Ä‘iá»‡n tá»­ kiá»ƒm tra trá»ng lÆ°á»£ng bÃ¬nh gas",
    exampleEn: "Could you put the cylinder on the weight scale to check?",
    exampleVi:
      "Báº¡n Ä‘áº·t bÃ¬nh lÃªn cÃ¢n kiá»ƒm tra trá»ng lÆ°á»£ng giÃºp mÃ¬nh Ä‘Æ°á»£c khÃ´ng?",
    expression: "right on weight",
    related: ["kilogram", "tare weight", "full weight"],
  },
  "gas-regulator": {
    id: "gas-regulator",
    word: "gas regulator",
    ipa: "/É¡Ã¦s ËˆreÉ¡jÊŠleÉªtÉ™r/",
    pos: "noun phrase",
    meaningVi: "Van Ä‘iá»u Ã¡p gas (á»•n Ä‘á»‹nh Ã¡p suáº¥t an toÃ n)",
    exampleEn: "A good gas regulator keeps the stove flame steady and safe.",
    exampleVi:
      "Van Ä‘iá»u Ã¡p tá»‘t giÃºp ngá»n lá»­a báº¿p á»•n Ä‘á»‹nh vÃ  an toÃ n.",
    expression: "attach the regulator tightly",
    related: ["pressure gauge", "valve", "gas hose"],
  },
  "gas-hose": {
    id: "gas-hose",
    word: "reinforced gas hose",
    ipa: "/ËŒriËÉªnËˆfÉ”Ërst É¡Ã¦s hoÊŠz/",
    pos: "noun phrase",
    meaningVi: "DÃ¢y dáº«n gas chá»‹u lá»±c chá»‘ng rÃ² rá»‰",
    exampleEn: "My old gas hose looks worn out, so I'd like a new one.",
    exampleVi:
      "DÃ¢y dáº«n gas cÅ© cá»§a mÃ¬nh hÆ¡i mÃ²n rá»“i, cho mÃ¬nh mua dÃ¢y má»›i.",
    expression: "replace a worn-out gas hose",
    related: ["hose clamp", "leak check", "regulator"],
  },
  "cylinder-valve": {
    id: "cylinder-valve",
    word: "cylinder valve",
    ipa: "/ËˆsÉªlÉªndÉ™r vÃ¦lv/",
    pos: "noun phrase",
    meaningVi: "Van khÃ³a Ä‘áº§u bÃ¬nh gas",
    exampleEn: "Turn off the cylinder valve right away if you smell gas.",
    exampleVi:
      "KhÃ³a van Ä‘áº§u bÃ¬nh gas ngay láº­p tá»©c náº¿u báº¡n ngá»­i tháº¥y mÃ¹i gas.",
    expression: "shut off / turn off the valve",
    related: ["safety seal", "knob", "gas leak"],
  },
  "portable-stove": {
    id: "portable-stove",
    word: "portable gas stove",
    ipa: "/ËˆpÉ”ËrtÉ™bl É¡Ã¦s stoÊŠv/",
    pos: "noun phrase",
    meaningVi: "Báº¿p gas mini di Ä‘á»™ng",
    exampleEn: "This portable gas stove uses small butane canisters.",
    exampleVi: "Chiáº¿c báº¿p gas mini nÃ y dÃ¹ng cÃ¡c bÃ¬nh gas nhá».",
    expression: "burner & ignition switch",
    related: ["portable gas canister", "flame", "cookware"],
  },
  "gas-leak-detector": {
    id: "gas-leak-detector",
    word: "gas leak detector",
    ipa: "/É¡Ã¦s liËk dÉªËˆtektÉ™r/",
    pos: "noun phrase",
    meaningVi: "Thiáº¿t bá»‹ cáº£m biáº¿n bÃ¡o rÃ² rá»‰ gas",
    exampleEn: "A gas leak detector sounds an alarm if gas builds up.",
    exampleVi:
      "Äáº§u bÃ¡o rÃ² rá»‰ gas sáº½ hÃº cÃ²i cáº£nh bÃ¡o náº¿u cÃ³ khÃ­ gas tÃ­ch tá»¥.",
    expression: "sound an alarm",
    related: ["gas leak", "ventilation", "safety"],
  },
  "fire-extinguisher": {
    id: "fire-extinguisher",
    word: "fire extinguisher",
    ipa: "/ËˆfaÉªÉ™r ÉªkËˆstÉªÅ‹É¡wÉªÊƒÉ™r/",
    pos: "noun phrase",
    meaningVi: "BÃ¬nh chá»¯a chÃ¡y",
    exampleEn: "Keep a fire extinguisher near the storage area for safety.",
    exampleVi:
      "LuÃ´n Ä‘á»ƒ bÃ¬nh chá»¯a chÃ¡y gáº§n khu kho Ä‘á»ƒ Ä‘áº£m báº£o an toÃ n.",
    expression: "flammable Â· no smoking",
    related: ["emergency", "safety guide", "hazard"],
  },
  "delivery-motorbike": {
    id: "delivery-motorbike",
    word: "delivery motorbike",
    ipa: "/dÉªËˆlÉªvÉ™ri ËˆmoÊŠtÉ™rbaÉªk/",
    pos: "noun phrase",
    meaningVi: "Xe mÃ¡y giao bÃ¬nh gas",
    exampleEn: "Ba Do loads the 12kg tank onto the delivery motorbike.",
    exampleVi: "BÃ¡ DÆ¡ cháº¥t bÃ¬nh 12kg lÃªn chiáº¿c xe mÃ¡y giao hÃ ng.",
    expression: "load onto the delivery motorbike",
    related: ["rear cargo rack", "rider", "express delivery"],
  },
  "rear-cargo-rack": {
    id: "rear-cargo-rack",
    word: "rear cargo rack",
    ipa: "/rÉªr ËˆkÉ‘ËrÉ¡oÊŠ rÃ¦k/",
    pos: "noun phrase",
    meaningVi: "GiÃ¡ sáº¯t chá»Ÿ hÃ ng phÃ­a sau yÃªn xe mÃ¡y",
    exampleEn: "Place the cylinder upright on the rear cargo rack.",
    exampleVi:
      "Äáº·t bÃ¬nh gas tháº³ng Ä‘á»©ng trÃªn giÃ¡ chá»Ÿ hÃ ng phÃ­a sau xe.",
    expression: "secure on the back rack",
    related: ["bungee straps", "delivery motorbike", "upright"],
  },
  "bungee-straps": {
    id: "bungee-straps",
    word: "bungee straps",
    ipa: "/ËˆbÊŒndÊ’i strÃ¦ps/",
    pos: "noun plural",
    meaningVi: "DÃ¢y cháº±ng co giÃ£n buá»™c cháº·t hÃ ng trÃªn xe mÃ¡y",
    exampleEn: "Strap the cylinder down tightly with bungee straps.",
    exampleVi: "Buá»™c cháº·t bÃ¬nh gas xuá»‘ng giÃ¡ xe báº±ng dÃ¢y cháº±ng.",
    expression: "strap it down tightly",
    related: ["all secured", "fasten", "rear cargo rack"],
  },
  "hand-truck": {
    id: "hand-truck",
    word: "cylinder hand truck",
    ipa: "/ËˆsÉªlÉªndÉ™r hÃ¦nd trÊŒk/",
    pos: "noun phrase",
    meaningVi: "Xe Ä‘áº©y tay chuyÃªn chá»Ÿ bÃ¬nh gas náº·ng (45kg)",
    exampleEn: "We always move 45kg tanks with a steel hand truck.",
    exampleVi:
      "ChÃºng tÃ´i luÃ´n di chuyá»ƒn bÃ¬nh 45kg báº±ng xe Ä‘áº©y thÃ©p.",
    expression: "wheel it out on a hand truck",
    related: ["heavy cylinder", "warehouse", "safe lifting"],
  },
  "delivery-board": {
    id: "delivery-board",
    word: "delivery schedule",
    ipa: "/dÉªËˆlÉªvÉ™ri ËˆskedÊ’uËl/",
    pos: "noun phrase",
    meaningVi: "Báº£ng lá»‹ch giao hÃ ng",
    exampleEn: "Your address is next on our afternoon delivery schedule.",
    exampleVi:
      "Äá»‹a chá»‰ nhÃ  báº¡n lÃ  Ä‘Æ¡n tiáº¿p theo trong lá»‹ch giao buá»•i chiá»u.",
    expression: "delivery time slot",
    related: ["dispatch", "address", "on the way"],
  },
  "deposit-receipt": {
    id: "deposit-receipt",
    word: "deposit receipt",
    ipa: "/dÉªËˆpÉ’zÉªt rÉªËˆsiËt/",
    pos: "noun phrase",
    meaningVi: "BiÃªn lai tiá»n cá»c vá» bÃ¬nh & hÃ³a Ä‘Æ¡n mua hÃ ng",
    exampleEn: "Keep your deposit receipt to get your $27 back later.",
    exampleVi:
      "Giá»¯ biÃªn lai tiá»n cá»c Ä‘á»ƒ sau nÃ y nháº­n láº¡i $27 tiá»n vá» bÃ¬nh nhÃ©.",
    expression: "refundable cylinder deposit",
    related: ["invoice", "refund", "payment"],
  },
};

export const GAS_QUESTS = [
  {
    id: "quest-first-delivery",
    title: "First Delivery (+50 XP)",
    descVi:
      "Chá»‘t 1 Ä‘Æ¡n giao bÃ¬nh lá»›n (12kg/45kg), xem BÃ¡ DÆ¡ rinh lÃªn xe mÃ¡y vÃ  bÆ°á»›c ra cá»­a kiá»ƒm tra xe ngoÃ i phá»‘.",
  },
  {
    id: "quest-safety-inspector",
    title: "Safety Inspector (+60 XP)",
    descVi:
      "Soi Ä‘á»§ 6 váº­t an toÃ n (Safety Seal, Scale, Regulator, Hose, Leak Detector, Extinguisher) & hoÃ n thÃ nh ká»‹ch báº£n rÃ² rá»‰ gas.",
  },
  {
    id: "quest-smart-saver",
    title: "Smart Saver (+45 XP)",
    descVi:
      "Äáº·t Ä‘á»•i tá»« 2 bÃ¬nh gas lá»›n trá»Ÿ lÃªn Ä‘á»ƒ kÃ­ch hoáº¡t miá»…n phÃ­ giao hÃ ng tiÃªu chuáº©n (BR-CGS-04).",
  },
];
