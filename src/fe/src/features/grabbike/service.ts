import { registry } from "../../engine/buildings";
import {
  cancelGrabBikeRide,
  getActiveGrabBike,
  payAndExitGrabBike,
  putOnGrabBikeHelmet,
  selectGrabBikeDestination,
  startGrabBikeRide,
  stopGrabBikeNow,
  useGrabBike,
} from "../../engine/grabBike";
import { formatVnd } from "../../engine/grabBikeBrand";

export interface ChatLine {
  role: "driver" | "player";

  en: string;

  vi?: string;
}

export interface DestinationOption {
  id: string;

  name: string;
}

export function listGrabBikeDestinations(): DestinationOption[] {
  return registry.map((b) => ({ id: b.id, name: b.name }));
}

function matchDestination(text: string): DestinationOption | null {
  const lower = text.toLowerCase();
  const options = listGrabBikeDestinations();
  for (const opt of options) {
    if (lower.includes(opt.name.toLowerCase()) || lower.includes(opt.id)) {
      return opt;
    }
  }
  if (
    lower.includes("starbucks") ||
    lower.includes("coffee") ||
    lower.includes("cafe")
  )
    return options.find((o) => o.id === "cafe") ?? null;
  if (
    lower.includes("gs25") ||
    lower.includes("market") ||
    lower.includes("supermarket")
  )
    return options.find((o) => o.id === "market") ?? null;
  if (lower.includes("pizza") || lower.includes("4p"))
    return options.find((o) => o.id === "pizza-house") ?? null;
  if (lower.includes("iig") || lower.includes("school"))
    return options.find((o) => o.id === "school") ?? null;
  if (
    lower.includes("cinema") ||
    lower.includes("cgv") ||
    lower.includes("movie")
  )
    return options.find((o) => o.id === "cinema") ?? null;
  if (lower.includes("pharmacy") || lower.includes("long chau"))
    return options.find((o) => o.id === "pharmacy") ?? null;
  if (lower.includes("library"))
    return options.find((o) => o.id === "library") ?? null;
  if (
    lower.includes("mb bank") ||
    lower.includes("bank") ||
    lower.includes("atm")
  )
    return options.find((o) => o.id === "union-bank") ?? null;
  if (
    lower.includes("police") ||
    lower.includes("cong an") ||
    lower.includes("công an")
  )
    return options.find((o) => o.id === "police-station") ?? null;
  if (
    lower.includes("fptshop") ||
    lower.includes("fpt shop") ||
    lower.includes("fpt electronics")
  )
    return options.find((o) => o.id === "gift-shop") ?? null;
  if (
    lower.includes("the gioi di dong") ||
    lower.includes("thegioididong") ||
    lower.includes("thế giới di động") ||
    lower.includes("tgdd") ||
    lower.includes("smartphone")
  )
    return options.find((o) => o.id === "pet-shop") ?? null;
  if (
    lower.includes("pnj") ||
    lower.includes("jewelry") ||
    lower.includes("jewellery") ||
    lower.includes("gold") ||
    lower.includes("diamond")
  )
    return options.find((o) => o.id === "medical-clinic") ?? null;
  if (
    lower.includes("vinmec") ||
    lower.includes("clinic") ||
    lower.includes("medical center") ||
    lower.includes("hospital")
  )
    return options.find((o) => o.id === "dental-clinic") ?? null;
  if (
    lower.includes("30shine") ||
    lower.includes("30 shine") ||
    lower.includes("barber") ||
    lower.includes("haircut") ||
    lower.includes("salon")
  )
    return options.find((o) => o.id === "barber-shop") ?? null;
  if (
    lower.includes("vietnam post") ||
    lower.includes("vnpost") ||
    lower.includes("bưu điện") ||
    lower.includes("post office") ||
    lower.includes("parcel")
  )
    return options.find((o) => o.id === "post-office") ?? null;
  if (
    lower.includes("bach hoa xanh") ||
    lower.includes("bách hóa xanh") ||
    lower.includes("bhx") ||
    lower.includes("grocery") ||
    lower.includes("vegetables") ||
    lower.includes("fruits")
  )
    return options.find((o) => o.id === "public-park") ?? null;
  return null;
}

/**
 * Contextual English conversation handler for GrabBike rides covering all 8 scenarios:
 * Booking, Fare, Directions, Changing destination, Travel time, Stopping, Paying, Small talk.
 */
export function processGrabBikeUtterance(text: string): ChatLine {
  const lower = text.toLowerCase().trim();
  const state = useGrabBike.getState();
  const bike = getActiveGrabBike();
  if (!bike) {
    return {
      role: "driver",
      en: "Please approach an available GrabBike first!",
      vi: "Vui lòng đến gần xe GrabBike đang trống trước nhé!",
    };
  }

  // 1. Cancel booking
  if (/\b(cancel|never\s*mind|no\s*thanks)\b/.test(lower)) {
    cancelGrabBikeRide();
    return {
      role: "driver",
      en: "No problem! Your booking is cancelled. Have a great day!",
      vi: "Không sao đâu! Chuyến đi đã được hủy. Chúc bạn một ngày tốt lành!",
    };
  }

  // 2. Ask to stop immediately
  if (
    /\b(stop here|drop me|pull over|stop please)\b/.test(lower) &&
    state.rideState === "IN_TRANSIT"
  ) {
    stopGrabBikeNow();
    return {
      role: "driver",
      en: `Sure, I'll pull over right here! Your fare is ${formatVnd(bike.fareVnd)}.`,
      vi: `Được rồi, mình dừng ngay đây nhé! Tiền xe của bạn là ${formatVnd(bike.fareVnd)}.`,
    };
  }

  // 3. Pay for the ride
  if (
    (/\b(pay|cash|card|momo|wallet|here you go|keep the change|thank)\b/.test(
      lower,
    ) &&
      state.rideState === "ARRIVED") ||
    lower === "__pay__"
  ) {
    const fare = formatVnd(bike.fareVnd);
    payAndExitGrabBike();
    return {
      role: "driver",
      en: `Thank you for paying ${fare}! Please take off your helmet carefully. See you next time!`,
      vi: `Cảm ơn bạn đã thanh toán ${fare}! Nhớ tháo mũ bảo hiểm cẩn thận nhé. Hẹn gặp lại!`,
    };
  }

  // 4. Ask about fare / price
  if (/\b(how much|fare|price|cost)\b/.test(lower)) {
    if (!bike.destinationId) {
      return {
        role: "driver",
        en: "The base fare is 15,000 dong. Where would you like to go so I can calculate the exact fare?",
        vi: "Giá mở cửa là 15,000 đồng. Bạn muốn đi đâu để mình báo giá chính xác nhé?",
      };
    }
    return {
      role: "driver",
      en: `The fare to ${bike.destinationName} is ${formatVnd(bike.fareVnd)}.`,
      vi: `Giá cước tới ${bike.destinationName} là ${formatVnd(bike.fareVnd)}.`,
    };
  }

  // 5. Ask about travel time
  if (/\b(how long|minutes|time|far)\b/.test(lower)) {
    const secs = Math.max(10, Math.round(bike.remainingMeters / 4.5));
    return {
      role: "driver",
      en: `It's about ${Math.round(bike.remainingMeters)} meters away — it will take around ${secs} seconds.`,
      vi: `Còn khoảng ${Math.round(bike.remainingMeters)} mét nữa — đi mất tầm ${secs} giây thôi.`,
    };
  }

  // 6. Put on helmet
  if (/\b(helmet|put on|ready)\b/.test(lower) && !bike.helmetOn) {
    putOnGrabBikeHelmet();
    return {
      role: "driver",
      en: bike.destinationId
        ? `Great, helmet is on! Ready to head to ${bike.destinationName}? Just say "Let's go".`
        : "Great, helmet is secured! Where would you like to go?",
      vi: bike.destinationId
        ? `Tốt lắm, đã đội mũ bảo hiểm! Sẵn sàng đi tới ${bike.destinationName} chưa? Nói "Let's go" nhé.`
        : "Tốt lắm, đã đội mũ bảo hiểm! Bạn muốn đi đâu nào?",
    };
  }

  // 7. Book or change destination
  const dest = matchDestination(lower);
  if (dest) {
    const res = selectGrabBikeDestination(dest.id, dest.name);
    if (res) {
      if (bike.rideState === "IN_TRANSIT") {
        return {
          role: "driver",
          en: `No problem! I'm rerouting to ${dest.name}. The updated fare is ${formatVnd(res.fareVnd)}.`,
          vi: `Không vấn đề! Mình đổi lộ trình sang ${dest.name} nhé. Giá cước mới là ${formatVnd(res.fareVnd)}.`,
        };
      }
      return {
        role: "driver",
        en: `Sure, ${dest.name}! The fare is ${formatVnd(res.fareVnd)}. Please put on your helmet.`,
        vi: `Được rồi, đi ${dest.name}! Giá cước là ${formatVnd(res.fareVnd)}. Bạn vui lòng đội mũ bảo hiểm nhé.`,
      };
    }
  }

  // 8. Confirm & start ride ("Okay, let's go")
  if (/\b(let'?s go|okay|ok|confirm|start|go ahead|yes)\b/.test(lower)) {
    if (!bike.destinationId) {
      return {
        role: "driver",
        en: "Where would you like to go? For example: Starbucks, GS25, Pizza 4P's, or IIG Vietnam.",
        vi: "Bạn muốn đi đâu nào? Ví dụ: Starbucks, GS25, Pizza 4P's hoặc IIG Vietnam.",
      };
    }
    startGrabBikeRide();
    return {
      role: "driver",
      en: `Hold on tight! We're heading to ${bike.destinationName} now.`,
      vi: `Bám chắc nhé! Chúng ta xuất phát tới ${bike.destinationName} đây.`,
    };
  }

  // 9. Directions / Small talk
  if (/\b(left|right|straight|turn|fast|slow)\b/.test(lower)) {
    return {
      role: "driver",
      en: "Got it! I'll follow the traffic lights and keep a safe speed.",
      vi: "Rõ rồi! Mình sẽ đi đúng đèn giao thông và giữ tốc độ an toàn.",
    };
  }
  if (/\b(hello|hi|how are you|weather|busy|nice)\b/.test(lower)) {
    return {
      role: "driver",
      en: `I'm doing great, thanks! Maple Street is lively today. ${bike.destinationId ? "Enjoy the ride!" : "Where would you like to go?"}`,
      vi: `Mình khỏe lắm, cảm ơn bạn! Phố hôm nay nhộn nhịp thật. ${bike.destinationId ? "Chúc bạn có chuyến đi vui vẻ!" : "Bạn muốn đi đâu nào?"}`,
    };
  }

  return {
    role: "driver",
    en: bike.destinationId
      ? `We're set for ${bike.destinationName} (${formatVnd(bike.fareVnd)}). Say "Let's go" to start, or ask "How much is the ride?".`
      : `Hello! I'm ${bike.driverName}, your GrabBike driver. Where would you like to go?`,
    vi: bike.destinationId
      ? `Điểm đến là ${bike.destinationName} (${formatVnd(bike.fareVnd)}). Nói "Let's go" để đi hoặc hỏi giá nhé.`
      : `Xin chào! Mình là tài xế GrabBike ${bike.driverName}. Bạn muốn đi đâu?`,
  };
}
