import type {
  CoachAnswerResponse,
  DialogueFallbackProvider,
  DialogueMode,
  DialogueTurnResponse,
  EnglishLevel,
  GrammarCorrectionDto,
  StartDialogueResponse,
} from "../../infrastructure/npcApi";

const CAFE_OFFLINE_VOCAB = [
  "espresso",
  "latte",
  "cappuccino",
  "americano",
  "oat milk",
  "almond milk",
  "croissant",
  "muffin",
  "cold brew",
  "mocha",
  "less ice",
  "less sugar",
  "for here",
  "to go",
  "receipt",
  "wi-fi",
  "wifi",
  "restroom",
  "napkin",
  "straw",
];

/**
 * Juniper Coffee-specific offline fallback used ONLY when the Spring Boot backend
 * is unreachable during frontend-only preview sessions. Keeps `infrastructure/npcApi.ts`
 * 100% shop-agnostic across all Wave 1+ businesses.
 */
export const cafeOfflineFallback: DialogueFallbackProvider = {
  start(params: {
    npcCode: string;
    englishLevel: EnglishLevel;
    mode: DialogueMode;
    scenarioCode?: string;
  }): StartDialogueResponse {
    const isFreeTalk = params.mode === "FREE_TALK";
    const isMaya = params.npcCode.includes("MAYA");
    const npcName = isMaya ? "Maya" : "Leo";
    return {
      conversationId: `offline-${Date.now()}`,
      learningSessionId: null,
      npcId: isMaya ? 2 : 1,
      npcCode: params.npcCode,
      npcName,
      roleName: isMaya ? "Floor Server" : "Barista",
      voiceKey: isMaya ? "en-US-female-bright" : "en-US-male-warm",
      englishLevel: params.englishLevel,
      mode: params.mode,
      scenarioCode: params.scenarioCode ?? null,
      scenarioTitle: isFreeTalk ? "Free Talk" : "Juniper Coffee Practice",
      objectives: [],
      openingReplyEn: isFreeTalk
        ? `Hey! I'm ${npcName}. Take your time — feel free to chat about anything or ask about our coffee!`
        : `Hi, welcome to Juniper Coffee! I'm ${npcName}. What can I get started for you today?`,
      openingReplyVi: isFreeTalk
        ? `Chào bạn! Mình là ${npcName}. Cứ thoải mái trò chuyện tự do bất kỳ chủ đề nào hoặc hỏi về cà phê nhé!`
        : `Chào bạn, mừng đến Juniper Coffee! Mình là ${npcName}. Hôm nay bạn muốn gọi món gì ạ?`,
      suggestedResponses: isFreeTalk
        ? [
            "How is your shift going today?",
            "What's the difference between a latte and a cappuccino?",
          ]
        : [
            "Hi! Could I get a medium iced latte with oat milk, please?",
            "What do you recommend today?",
          ],
    };
  },

  turn(
    conversationId: string,
    params: { message: string; mode: DialogueMode },
  ): DialogueTurnResponse {
    const raw = params.message.trim();
    const lower = raw.toLowerCase();
    const matchedVocabulary = CAFE_OFFLINE_VOCAB.filter((w) =>
      lower.includes(w),
    );
    const hasWantBuy =
      lower.includes("want buy") || lower.includes("want order");
    const grammarFeedback: GrammarCorrectionDto | null = hasWantBuy
      ? {
          hasError: true,
          originalText: raw,
          correctedText: "I'd like to order an iced latte, please.",
          explanation:
            "Sau 'want' cần 'to' ('want to order'), và dùng 'I'd like...' hoặc 'Could I get...' sẽ tự nhiên hơn.",
        }
      : null;

    if (/\b(code|python|java)\b/.test(lower)) {
      return {
        conversationId,
        playerMessageId: Date.now(),
        npcMessageId: Date.now() + 1,
        mode: params.mode,
        replyEn:
          "Haha, I'm just Leo the barista — I know espresso beans much better than coding! Want to chat about your day or try a drink?",
        replyVi:
          "Haha, mình chỉ là Leo pha chế thôi — mình rành hạt cà phê hơn viết code! Bạn muốn tám chuyện trong ngày hay thử món nước không?",
        suggestedResponses: [
          "What drink do you recommend?",
          "How busy is the cafe today?",
        ],
        grammarFeedback,
        action: null,
        completedObjectiveCodes: [],
        matchedVocabulary,
        provider: "offline-fallback",
      };
    }

    if (lower.includes("wifi") || lower.includes("wi-fi")) {
      return {
        conversationId,
        playerMessageId: Date.now(),
        npcMessageId: Date.now() + 1,
        mode: params.mode,
        replyEn:
          "Sure! Our guest Wi-Fi is JuniperGuest and the password is coffee2025.",
        replyVi:
          "Được ngay! Wi-Fi khách là JuniperGuest và mật khẩu là coffee2025 nhé.",
        suggestedResponses: [
          "Thanks! Could I also get an iced latte?",
          "Where is the restroom?",
        ],
        grammarFeedback,
        action: { actionCode: "PROVIDE_WIFI_INFO", parameters: {} },
        completedObjectiveCodes: [],
        matchedVocabulary,
        provider: "offline-fallback",
      };
    }

    const drinkMatch = lower.match(
      /\b(oat latte|matcha latte|caramel macchiato|cold brew|iced latte|latte|cappuccino|americano|mocha|espresso|tea)\b/,
    );
    if (drinkMatch) {
      const itemName = drinkMatch[1]
        .split(" ")
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join(" ");
      const size = lower.includes("small")
        ? "S"
        : lower.includes("large")
          ? "L"
          : "M";
      const temp = lower.includes("hot") ? "hot" : "iced";
      return {
        conversationId,
        playerMessageId: Date.now(),
        npcMessageId: Date.now() + 1,
        mode: params.mode,
        replyEn: `Got it! One ${size === "S" ? "small" : size === "L" ? "large" : "medium"} ${temp} ${itemName} coming right up at the bar!`,
        replyVi: `Rõ rồi! Một ly ${itemName} (${temp}) đang được pha ngay tại quầy cho bạn nhé!`,
        suggestedResponses: [
          "Thank you! I'll pay by card.",
          "Can I also get a butter croissant?",
        ],
        grammarFeedback,
        action: {
          actionCode: "CREATE_ORDER",
          parameters: { itemName, size, temperature: temp },
        },
        completedObjectiveCodes: ["CHOOSE_DRINK_SIZE"],
        matchedVocabulary,
        provider: "offline-fallback",
      };
    }

    return {
      conversationId,
      playerMessageId: Date.now(),
      npcMessageId: Date.now() + 1,
      mode: params.mode,
      replyEn:
        params.mode === "FREE_TALK"
          ? "That sounds great! It's always nice chatting with guests here. Are you practicing English for work, school, or travel?"
          : "Welcome! Our popular drinks are Iced Oat Latte ($5.50) and Cappuccino ($4.50). What would you like to try?",
      replyVi:
        params.mode === "FREE_TALK"
          ? "Nghe hay quá! Rất vui được trò chuyện với bạn. Bạn đang luyện tiếng Anh để đi làm, đi học hay du lịch vậy?"
          : "Chào bạn! Món bán chạy của quán là Iced Oat Latte ($5.50) và Cappuccino ($4.50). Bạn muốn thử món nào?",
      suggestedResponses: [
        "I'm practicing English for everyday communication!",
        "Could I get a medium iced oat latte, please?",
      ],
      grammarFeedback,
      action: null,
      completedObjectiveCodes: [],
      matchedVocabulary,
      provider: "offline-fallback",
    };
  },

  coach(conversationId: string, question: string): CoachAnswerResponse {
    const q = question.toLowerCase();
    if (q.includes("to go") || q.includes("take") || q.includes("mang đi")) {
      return {
        conversationId,
        answerVi:
          "'For here' dùng khi ngồi uống tại quán, còn 'to go' (Mỹ) hoặc 'takeaway' (Anh/Úc) dùng khi mang đi. Nói ngắn gọn: 'Medium iced latte to go, please.'",
        naturalExampleEn: "Could I get a medium iced latte to go, please?",
        pronunciationTip: "Nhấn nhẹ vào 'to GO' (/tə ˈɡoʊ/).",
        suggestedVocabWord: "for here or to go",
        suggestedVocabMeaningVi: "dùng tại quán hay mang đi",
        provider: "offline-fallback",
      };
    }
    return {
      conversationId,
      answerVi:
        "Mẹo nói tự nhiên khi gọi món: dùng 'Could I get...' hoặc 'I'd like...' thay vì 'I want buy...'. Ví dụ muốn ít đá ít đường chỉ cần thêm 'with less ice and less sugar'.",
      naturalExampleEn:
        "Could I get a medium iced oat latte with less ice, please?",
      pronunciationTip: "Đọc nối 'Could I' → /kʊdaɪ/, trọng âm ở 'LAT-te'.",
      suggestedVocabWord: "Could I get...",
      suggestedVocabMeaningVi: "Cho mình gọi... (lịch sự, tự nhiên)",
      provider: "offline-fallback",
    };
  },
};
