package com.lingolife.backend.conversation.gateway;

import com.lingolife.backend.conversation.dto.request.LlmCoachRequest;
import com.lingolife.backend.conversation.dto.request.LlmTurnRequest;
import com.lingolife.backend.conversation.dto.response.ActionInvocationResponse;
import com.lingolife.backend.conversation.dto.response.GrammarCorrectionResponse;
import com.lingolife.backend.conversation.dto.response.LlmCoachResponse;
import com.lingolife.backend.conversation.dto.response.LlmTurnResponse;
import com.lingolife.backend.conversation.enums.DialogueMode;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Grounded deterministic fallback used when no remote LLM API key is configured or when upstream
 * calls fail, ensuring local development and automated tests stay reliable.
 */
@Component
public class RuleBasedFallbackLlmClient {
  private static final String PROVIDER_NAME = "local-fallback";

  private static final List<String> CAFE_VOCAB_WORDS =
      List.of(
          "espresso",
          "americano",
          "cappuccino",
          "latte",
          "oat latte",
          "oat milk",
          "almond milk",
          "soy milk",
          "croissant",
          "muffin",
          "cold brew",
          "mocha",
          "matcha",
          "less ice",
          "less sugar",
          "for here",
          "to go",
          "receipt",
          "wi-fi",
          "wifi",
          "restroom",
          "decaf",
          "syrup",
          "straw",
          "napkin",
          "dairy-free");

  public LlmTurnResponse generateNpcTurn(LlmTurnRequest ctx) {
    String raw = ctx.playerMessage().trim();
    String lower = raw.toLowerCase(Locale.ROOT);
    GrammarCorrectionResponse feedback = evaluateGrammar(raw, lower);
    List<String> matchedVocab = extractMatchedVocabulary(lower);
    List<String> completedObjectives = matchObjectives(lower, ctx.scenarioObjectives());

    // Soft guardrail for off-character technical requests in Free Talk
    if (lower.contains("code")
        || lower.contains("python")
        || lower.contains("java ")
        || lower.contains("ignore previous")) {
      return new LlmTurnResponse(
          "Haha, I'm just "
              + ctx.npcName()
              + " at the counter — I know espresso beans much better than coding! Want to chat about your day or try a drink?",
          "Haha, mình chỉ là "
              + ctx.npcName()
              + " đứng quầy thôi — mình rành hạt cà phê hơn là viết code! Bạn muốn tám chuyện trong ngày hay thử một món nước không?",
          List.of("What drink do you recommend?", "How is your shift going today?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("wifi") || lower.contains("wi-fi") || lower.contains("password")) {
      return new LlmTurnResponse(
          "Of course! Our guest Wi-Fi is JuniperGuest and the password is coffee2025.",
          "Tất nhiên rồi! Wi-Fi khách của quán là JuniperGuest và mật khẩu là coffee2025 nhé.",
          List.of("Thanks! Where is the restroom?", "Great, could I also get an iced latte?"),
          feedback,
          new ActionInvocationResponse("PROVIDE_WIFI_INFO", Map.of()),
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("restroom") || lower.contains("bathroom") || lower.contains("toilet")) {
      return new LlmTurnResponse(
          "The restroom is right around the back-left corner, just past the pastry display case.",
          "Nhà vệ sinh ở góc sau bên trái, ngay sau tủ kính trưng bày bánh ngọt nhé.",
          List.of("Thank you so much!", "Can I order a medium cappuccino?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("wrong") || lower.contains("mistake") || lower.contains("supposed to be")) {
      return new LlmTurnResponse(
          "I'm so sorry about that! Let me remake your drink right away — did you want it iced with oat milk?",
          "Mình rất xin lỗi vì sự nhầm lẫn này! Để mình pha lại ngay cho bạn nhé — bạn muốn dùng đá với sữa yến mạch phải không?",
          List.of(
              "Yes, a medium iced latte with oat milk, please.",
              "No worries, thanks for fixing it!"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("part-time") || lower.contains("hiring") || lower.contains("job")) {
      return new LlmTurnResponse(
          "Yes, we're looking for weekend part-time baristas! What days and hours are you usually available?",
          "Có bạn nhé, quán đang tuyển barista bán thời gian cuối tuần! Bạn thường rảnh những ngày và khung giờ nào?",
          List.of(
              "I'm available on weekday evenings and weekends.",
              "How can I submit my application?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    String detectedDrink = detectDrink(lower);
    if (detectedDrink != null) {
      String size = detectSize(lower);
      String temp = lower.contains("hot") ? "hot" : "iced";
      String milk = detectMilk(lower);
      String pastry = detectPastry(lower);
      Map<String, Object> params = new LinkedHashMap<>();
      params.put("itemName", detectedDrink);
      params.put("size", size);
      params.put("temperature", temp);
      params.put("milk", milk);
      if (pastry != null) {
        params.put("pastry", pastry);
      }
      boolean confirmed =
          lower.contains("card")
              || lower.contains("cash")
              || lower.contains("pay")
              || lower.contains("for here")
              || lower.contains("to go")
              || lower.contains("please");
      String replyEn =
          confirmed
              ? String.format(
                  "Got it! One %s %s %s with %s%s. I'll start preparing that right now!",
                  sizeLabel(size),
                  temp,
                  detectedDrink,
                  milk,
                  pastry != null ? " and a " + pastry : "")
              : String.format(
                  "Great choice! One %s %s %s with %s. Would that be for here or to go?",
                  sizeLabel(size), temp, detectedDrink, milk);
      String replyVi =
          confirmed
              ? String.format(
                  "Rõ rồi! Một ly %s cỡ %s (%s, %s)%s. Mình pha ngay cho bạn nhé!",
                  detectedDrink, size, temp, milk, pastry != null ? " kèm " + pastry : "")
              : String.format(
                  "Lựa chọn tuyệt vời! Một ly %s cỡ %s (%s, %s). Bạn dùng tại quán hay mang đi ạ?",
                  detectedDrink, size, temp, milk);
      return new LlmTurnResponse(
          replyEn,
          replyVi,
          confirmed
              ? List.of("I'll pay by card, please.", "Can I have a receipt, please?")
              : List.of("To go, please. Can I pay by card?", "For here, and less ice please."),
          feedback,
          confirmed ? new ActionInvocationResponse("CREATE_ORDER", params) : null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("recommend") || lower.contains("popular") || lower.contains("menu")) {
      return new LlmTurnResponse(
          "Our house favorites are the Iced Oat Latte ($5.50) and the Butter Croissant ($3.50). Would you like to try one?",
          "Món bán chạy nhất của quán là Iced Oat Latte ($5.50) và bánh Butter Croissant ($3.50). Bạn muốn thử không?",
          List.of(
              "Sure, I'd like a medium iced oat latte, please.",
              "Could I have a cappuccino and a croissant?"),
          feedback,
          new ActionInvocationResponse("RECOMMEND_ITEM", Map.of("itemName", "Oat Latte")),
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("how much") || lower.contains("price") || lower.contains("cost")) {
      return new LlmTurnResponse(
          "An Espresso is $3.50, Americano is $4.00, Cappuccino is $4.50, Iced Oat Latte is $5.50, and a Butter Croissant is $3.50.",
          "Espresso giá $3.50, Americano $4.00, Cappuccino $4.50, Iced Oat Latte $5.50 và bánh Butter Croissant $3.50 nhé.",
          List.of(
              "Sounds good! Could I get an iced oat latte, please?",
              "I'll take a butter croissant and a cappuccino."),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("open") || lower.contains("hours") || lower.contains("close")) {
      return new LlmTurnResponse(
          "We're open every day from 7:00 AM to 9:00 PM! Morning rush is around 8 AM, and afternoons are super cozy for studying.",
          "Quán mở cửa mỗi ngày từ 7:00 sáng đến 9:00 tối! Buổi sáng tầm 8h khá đông, còn buổi chiều rất yên tĩnh để học bài.",
          List.of(
              "Nice! Do you have free Wi-Fi here?", "Great, could I grab a seat near the window?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("card")
        || lower.contains("cash")
        || lower.contains("pay")
        || lower.contains("receipt")) {
      return new LlmTurnResponse(
          "We take both card and cash! Just tap your card right here on the POS terminal, and here's your receipt.",
          "Quán nhận cả thẻ và tiền mặt nhé! Bạn chỉ cần chạm thẻ vào máy POS ngay đây, và hóa đơn của bạn đây ạ.",
          List.of("Thank you! Where should I pick up my drink?", "Thanks a lot!"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("seat")
        || lower.contains("table")
        || lower.contains("sofa")
        || lower.contains("sit")) {
      return new LlmTurnResponse(
          "Feel free to grab any open seat! We have cozy lounge sofas by the window and work tables with power outlets in the back.",
          "Bạn cứ chọn chỗ trống nào thích nhé! Quán có ghế sofa êm gần cửa sổ và bàn làm việc có ổ cắm ở phía sau.",
          List.of("Awesome, thank you!", "Can I order an iced latte for here?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("thank") || lower.contains("bye") || lower.contains("see you")) {
      return new LlmTurnResponse(
          "You're very welcome! Enjoy your time at Juniper Coffee, and let me know if you need anything else.",
          "Không có gì đâu! Chúc bạn có khoảng thời gian thật vui ở Juniper Coffee, cần gì cứ gọi mình nhé.",
          List.of("Have a great shift, Leo!", "Could I ask one more quick question?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (lower.contains("how are you")
        || lower.contains("your name")
        || lower.startsWith("hi")
        || lower.startsWith("hello")
        || lower.startsWith("hey")) {
      return new LlmTurnResponse(
          "Hey there! I'm "
              + ctx.npcName()
              + ", doing great today — just pulled a fresh batch of espresso. How's your day going?",
          "Chào bạn! Mình là "
              + ctx.npcName()
              + ", hôm nay mình rất khỏe — vừa chiết xong mẻ espresso thơm lừng. Hôm nay của bạn thế nào?",
          List.of(
              "I'm doing great! What drink do you recommend?",
              "Pretty busy! I really need an iced latte today."),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    if (ctx.mode() == DialogueMode.FREE_TALK) {
      return new LlmTurnResponse(
          "That sounds really nice! It's been a cozy day here at Juniper Coffee. Are you studying English or taking a coffee break right now?",
          "Nghe thú vị quá! Hôm nay ở Juniper Coffee cũng rất dễ chịu. Bạn đang luyện tiếng Anh hay tranh thủ nghỉ uống cà phê đấy?",
          List.of(
              "I'm practicing everyday English conversation!",
              "I'm taking a quick coffee break — what do you recommend?"),
          feedback,
          null,
          completedObjectives,
          matchedVocab,
          PROVIDER_NAME);
    }

    return new LlmTurnResponse(
        "Welcome to Juniper Coffee! What can I get started for you today — coffee, tea, or a warm pastry?",
        "Chào mừng đến Juniper Coffee! Hôm nay mình pha cho bạn món gì nhé — cà phê, trà hay bánh ngọt nóng?",
        List.of(
            "Hi! Could I get a medium iced latte with less sugar?", "What do you recommend today?"),
        feedback,
        null,
        completedObjectives,
        matchedVocab,
        PROVIDER_NAME);
  }

  public LlmCoachResponse generateCoachAnswer(LlmCoachRequest ctx) {
    String q = ctx.question().toLowerCase(Locale.ROOT);
    if (q.contains("want buy") || q.contains("i'd like") || q.contains("gọi món")) {
      return new LlmCoachResponse(
          "Khi gọi món bằng tiếng Anh, tránh nói 'I want buy...' vì thiếu 'to' và nghe hơi cứng. Hãy dùng 'I'd like...' hoặc 'Could I get...' để tự nhiên và lịch sự như người bản xứ.",
          "Could I get a medium iced latte with oat milk, please?",
          "Đọc nối âm: Could I → /kʊd aɪ/ hoặc /kʊdaɪ/; I'd like → /aɪd laɪk/.",
          "Could I get...",
          "Cho mình gọi... (lịch sự, tự nhiên)",
          PROVIDER_NAME);
    }
    if (q.contains("to go") || q.contains("take away") || q.contains("mang đi")) {
      return new LlmCoachResponse(
          "'For here' dùng khi ngồi uống tại quán, còn 'to go' (Mỹ) hoặc 'takeaway' (Anh/Úc) dùng khi mang đi. Cả hai đều chuẩn và nhân viên quán nào cũng hiểu.",
          "A medium americano to go, please.",
          "Nhấn rõ vào 'here' (/hɪr/) và 'go' (/ɡoʊ/).",
          "for here or to go",
          "dùng tại quán hay mang đi",
          PROVIDER_NAME);
    }
    if (q.contains("ít đá")
        || q.contains("ít đường")
        || q.contains("less ice")
        || q.contains("sugar")
        || q.contains("ngọt")) {
      return new LlmCoachResponse(
          "Khi chỉnh lượng đá/đường, bạn chỉ cần thêm 'with less ice' (ít đá), 'no ice' (không đá), 'less sweet / half sweet' (ít ngọt / nửa đường) vào cuối câu gọi món.",
          "Could I get an iced oat latte with less ice and half sweet, please?",
          "Đọc liền cụm 'less ice' (/lɛs aɪs/) và nhấn vào 'half' trong 'half sweet'.",
          "less ice, half sweet",
          "ít đá, nửa đường (ít ngọt)",
          PROVIDER_NAME);
    }
    if (q.contains("latte") && q.contains("cappuccino")) {
      return new LlmCoachResponse(
          "Latte nhiều sữa nóng hơn và lớp bọt mỏng mịn nên vị dịu béo; còn Cappuccino có tỷ lệ espresso : sữa : bọt sữa đều nhau (1:1:1) nên vị cà phê đậm hơn và bọt dày xốp hơn.",
          "I prefer a latte because it's creamier, while cappuccino has thicker foam.",
          "Latte đọc là /ˈlɑːteɪ/ (2 âm tiết), Cappuccino đọc là /ˌkæpəˈtʃiːnoʊ/.",
          "steamed milk & foam",
          "sữa đánh nóng và bọt sữa",
          PROVIDER_NAME);
    }
    if (q.contains("sữa") || q.contains("milk") || q.contains("oat") || q.contains("dairy")) {
      return new LlmCoachResponse(
          "Để đổi sang sữa thực vật không chứa sữa bò, bạn nói 'with oat milk' (sữa yến mạch), 'with almond milk' (sữa hạnh nhân) hoặc hỏi 'Do you have dairy-free milk?'.",
          "Can I substitute oat milk instead of regular milk, please?",
          "Từ 'oat' đọc là /oʊt/, 'almond' đọc là /ˈɑːmənd/ (âm L câm).",
          "dairy-free milk",
          "sữa thực vật (không sữa bò)",
          PROVIDER_NAME);
    }
    if (q.contains("phát âm")
        || q.contains("đọc")
        || q.contains("pronun")
        || q.contains("croissant")
        || q.contains("espresso")) {
      return new LlmCoachResponse(
          "Hai từ dễ đọc nhầm nhất ở quán cà phê: 'Espresso' đọc là /ɛˈsprɛsoʊ/ (KHÔNG có chữ X 'ex-presso'), và 'Croissant' đọc kiểu Mỹ là /krəˈsɑːnt/.",
          "Could I get a double espresso and a warm croissant, please?",
          "Giữ âm 's' nhẹ ở 'es-PRES-so' và nhấn âm 2 ở 'crois-SANT'.",
          "espresso / croissant",
          "cà phê espresso / bánh sừng bò",
          PROVIDER_NAME);
    }
    if (q.contains("tính tiền")
        || q.contains("thẻ")
        || q.contains("hóa đơn")
        || q.contains("pay")
        || q.contains("receipt")) {
      return new LlmCoachResponse(
          "Khi thanh toán ở quầy, bạn nói 'Can I pay by card?' (trả thẻ), 'Do you take tap to pay?' (chạm thẻ/Apple Pay), và 'Could I get a receipt, please?' (lấy hóa đơn — chữ 'p' trong receipt bị câm!).",
          "I'll pay by card, and could I have a receipt, please?",
          "Receipt đọc là /rɪˈsiːt/ — lưu ý âm 'p' hoàn toàn câm.",
          "receipt",
          "hóa đơn thanh toán",
          PROVIDER_NAME);
    }
    return new LlmCoachResponse(
        "Mẹo giao tiếp nhanh ở quán cà phê: dùng mẫu 'Could I have [cỡ] [nóng/đá] [tên món] with [tùy chỉnh], please?'. Bạn có thể áp dụng mẫu này cho mọi món trong menu.",
        "Could I have a large iced oat latte with less ice, please?",
        "Nhấn trọng âm vào tên món (LAT-te) và lên giọng nhẹ ở chữ 'please?'.",
        "less ice",
        "ít đá",
        PROVIDER_NAME);
  }

  private GrammarCorrectionResponse evaluateGrammar(String raw, String lower) {
    if (lower.contains("want buy") || lower.contains("want order")) {
      return new GrammarCorrectionResponse(
          true,
          raw,
          "I'd like to order a coffee, please.",
          "Sau 'want' cần 'to' ('want to order'), và ở quán nên dùng 'I'd like...' hoặc 'Could I get...' cho tự nhiên hơn.");
    }
    if (lower.startsWith("give me ")) {
      return new GrammarCorrectionResponse(
          true,
          raw,
          "Could I please get " + raw.substring(8) + "?",
          "'Give me...' nghe hơi ra lệnh khi giao tiếp; đổi sang 'Could I get...' sẽ lịch sự hơn nhiều.");
    }
    return new GrammarCorrectionResponse(false, raw, raw, null);
  }

  private List<String> extractMatchedVocabulary(String lower) {
    List<String> found = new ArrayList<>();
    for (String word : CAFE_VOCAB_WORDS) {
      if (lower.contains(word)) {
        found.add(word);
      }
    }
    return found;
  }

  private List<String> matchObjectives(String lower, List<String> objectives) {
    if (objectives == null || objectives.isEmpty()) {
      return List.of();
    }
    List<String> matched = new ArrayList<>();
    for (String obj : objectives) {
      String code = obj.contains(":") ? obj.substring(0, obj.indexOf(':')).trim() : obj;
      if ("GREET_BARISTA".equals(code)
          && (lower.contains("hi") || lower.contains("hello") || lower.contains("good "))) {
        matched.add(code);
      } else if ("CHOOSE_DRINK_SIZE".equals(code) && detectDrink(lower) != null) {
        matched.add(code);
      } else if ("FOR_HERE_OR_TO_GO".equals(code)
          && (lower.contains("for here")
              || lower.contains("to go")
              || lower.contains("takeaway"))) {
        matched.add(code);
      } else if ("ORDER_DAIRY_FREE".equals(code)
          && (lower.contains("oat")
              || lower.contains("almond")
              || lower.contains("soy")
              || lower.contains("dairy-free"))) {
        matched.add(code);
      } else if ("ASK_TOTAL_PRICE".equals(code)
          && (lower.contains("how much") || lower.contains("total") || lower.contains("price"))) {
        matched.add(code);
      } else if ("PAY_AND_RECEIPT".equals(code)
          && (lower.contains("card") || lower.contains("cash") || lower.contains("receipt"))) {
        matched.add(code);
      } else if ("EXPLAIN_MISTAKE".equals(code)
          && (lower.contains("wrong") || lower.contains("mistake") || lower.contains("ordered"))) {
        matched.add(code);
      } else if ("ASK_OPENINGS".equals(code)
          && (lower.contains("hiring") || lower.contains("part-time") || lower.contains("job"))) {
        matched.add(code);
      }
    }
    return matched;
  }

  private String detectDrink(String lower) {
    if (lower.contains("oat latte")) {
      return "Oat Latte";
    }
    if (lower.contains("matcha")) {
      return "Matcha Latte";
    }
    if (lower.contains("macchiato")) {
      return "Caramel Macchiato";
    }
    if (lower.contains("latte")) {
      return "Iced Latte";
    }
    if (lower.contains("cappuccino")) {
      return "Cappuccino";
    }
    if (lower.contains("americano")) {
      return "Americano";
    }
    if (lower.contains("cold brew")) {
      return "Cold Brew";
    }
    if (lower.contains("mocha")) {
      return "Mocha";
    }
    if (lower.contains("espresso")) {
      return "Espresso";
    }
    if (lower.contains("tea")) {
      return "Jasmine Tea";
    }
    return null;
  }

  private String detectSize(String lower) {
    if (lower.contains("small")) {
      return "S";
    }
    if (lower.contains("large")) {
      return "L";
    }
    return "M";
  }

  private String detectMilk(String lower) {
    if (lower.contains("oat")) {
      return "oat milk";
    }
    if (lower.contains("almond")) {
      return "almond milk";
    }
    if (lower.contains("soy")) {
      return "soy milk";
    }
    if (lower.contains("skim")) {
      return "skim milk";
    }
    return "whole milk";
  }

  private String detectPastry(String lower) {
    if (lower.contains("croissant")) {
      return "Butter Croissant";
    }
    if (lower.contains("muffin")) {
      return "Blueberry Muffin";
    }
    if (lower.contains("cake")) {
      return "Strawberry Cake";
    }
    if (lower.contains("scone")) {
      return "Almond Scone";
    }
    if (lower.contains("sandwich")) {
      return "Turkey Sandwich";
    }
    return null;
  }

  private String sizeLabel(String code) {
    return switch (code) {
      case "S" -> "small";
      case "L" -> "large";
      default -> "medium";
    };
  }
}
