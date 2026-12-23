import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "../../src/fe/node_modules/@playwright/test/index.mjs";

const brandDir = path.resolve("assets/brands/longchau");
const logoSvgPath = path.join(brandDir, "logo", "longchau.svg");
const texDir = path.join(brandDir, "textures");
const pubTexDir = path.resolve("src/fe/public/assets/brands/longchau/textures");
const catalogOutPath = path.resolve("src/fe/src/engine/pharmacy/catalogData.json");

mkdirSync(texDir, { recursive: true });
mkdirSync(pubTexDir, { recursive: true });
mkdirSync(path.dirname(catalogOutPath), { recursive: true });

const logoUri = `data:image/svg+xml;base64,${readFileSync(logoSvgPath).toString("base64")}`;

// ===========================================================================
// 192-SKU Pharmacy Catalog (8 Departments x 24 Distinct Packaging Variations)
// Safe educational simulation names — no real dosage instructions or claims.
// ===========================================================================
const DEPARTMENTS = [
  {
    name: "Vitamins & Supplements",
    accent: "#1250DC",
    band: "#E8F1FF",
    prescriptionOnly: false,
    bases: [
      ["Vitamin C 500", "Vitamin C 500", "vitamin_bottle", 650, "/ˈvaɪtəmɪn siː/", "Do you have Vitamin C tablets for daily wellness?"],
      ["Vitamin D3 Drops", "Vitamin D3 nhỏ giọt", "glass_bottle", 920, "/ˈvaɪtəmɪn diː θriː/", "I am looking for Vitamin D3 supplements."],
      ["Omega-3 Fish Oil", "Dầu cá Omega-3", "vitamin_bottle", 1280, "/oʊˈmeɪɡə θriː/", "Where can I find Omega-3 softgels?"],
      ["Daily Multivitamin", "Vitamin tổng hợp hằng ngày", "vitamin_bottle", 1150, "/ˌmʌltiˈvaɪtəmɪn/", "Is this daily multivitamin suitable for adults?"],
      ["Zinc Complex", "Viên uống kẽm", "vitamin_bottle", 740, "/zɪŋk ˈkɒmpleks/", "Could you show me the zinc supplements?"],
      ["Magnesium Calm", "Viên uống Magie", "vitamin_bottle", 890, "/mæɡˈniːziəm/", "How much does this magnesium bottle cost?"],
      ["Calcium + D3", "Canxi + D3", "vitamin_bottle", 980, "/ˈkælsiəm/", "Are these calcium tablets easy to swallow?"],
      ["Probiotic Balance", "Men vi sinh cân bằng", "med_box", 1340, "/ˌproʊbaɪˈɒtɪk/", "Do I need to keep probiotics in the fridge?"],
      ["Iron Plus B12", "Sắt và Vitamin B12", "blister_pack", 780, "/ˈaɪən plʌs biː twelv/", "I would like a pack of Iron Plus B12."],
      ["B-Complex Energy", "Vitamin nhóm B", "vitamin_bottle", 820, "/biː ˈkɒmpleks/", "Where is the Vitamin B-Complex section?"],
      ["Collagen Peptide", "Collagen thủy phân", "glass_bottle", 1850, "/ˈkɒlədʒən/", "Is this collagen drink sugar-free?"],
      ["Electrolyte Powder", "Bột điện giải", "med_box", 490, "/ɪˈlektrəlaɪt/", "I need electrolyte packets for hydration."],
    ],
    variants: ["Daily Pack", "Plus Formula"],
  },
  {
    name: "Personal Care",
    accent: "#0E7490",
    band: "#E6F7FA",
    prescriptionOnly: false,
    bases: [
      ["Herbal Shampoo", "Dầu gội thảo dược", "syrup_bottle", 790, "/ˈhɜːrbəl ʃæmˈpuː/", "Do you carry gentle herbal shampoo?"],
      ["Mild Body Wash", "Sữa tắm dịu nhẹ", "syrup_bottle", 680, "/ˈbɒdi wɒʃ/", "This mild body wash smells very fresh."],
      ["Hand Sanitizer Gel", "Gel rửa tay khô", "vitamin_bottle", 320, "/hænd ˈsænɪtaɪzər/", "Where can I find travel-size hand sanitizer?"],
      ["Antibacterial Soap", "Xà phòng kháng khuẩn", "med_box", 290, "/ˌæntibækˈtɪəriəl soʊp/", "I would like two bars of antibacterial soap."],
      ["Fresh Deodorant", "Lăn khử mùi dịu nhẹ", "vitamin_bottle", 460, "/diˈoʊdərənt/", "Is this deodorant alcohol-free?"],
      ["Scalp Care Rinse", "Dầu xả chăm sóc da đầu", "syrup_bottle", 840, "/skælp keər/", "Could you recommend a mild scalp conditioner?"],
      ["Foaming Hand Wash", "Nước rửa tay tạo bọt", "syrup_bottle", 420, "/ˈfoʊmɪŋ hænd wɒʃ/", "This foaming hand wash is gentle on skin."],
      ["Cooling Body Mist", "Xịt khoáng cơ thể", "glass_bottle", 590, "/ˈbɒdi mɪst/", "How much is this cooling body mist?"],
      ["Cotton Swabs", "Tăm bông y tế", "med_box", 220, "/ˈkɒtən swɒbz/", "Excuse me, where are the cotton swabs?"],
      ["Refreshing Wipes", "Khăn ướt làm mát", "med_box", 260, "/rɪˈfreʃɪŋ waɪps/", "I need a small pack of refreshing wipes."],
      ["Foot Care Cream", "Kem dưỡng gót chân", "cream_tube", 540, "/fʊt keər kriːm/", "Does this foot cream absorb quickly?"],
      ["Gentle Cleansing Bar", "Bánh xà phòng dịu nhẹ", "med_box", 350, "/ˈklenzɪŋ bɑːr/", "Is this cleansing bar fragrance-free?"],
    ],
    variants: ["Classic", "Sensitive"],
  },
  {
    name: "Skincare",
    accent: "#0284C7",
    band: "#E8F5FF",
    prescriptionOnly: false,
    bases: [
      ["SPF50+ Sunscreen", "Kem chống nắng SPF50+", "cream_tube", 1250, "/ˈsʌnskriːn/", "Is this SPF50+ sunscreen water-resistant?"],
      ["Ceramide Moisturizer", "Kem dưỡng ẩm Ceramide", "cream_tube", 1420, "/ˈmɔɪstʃəraɪzər/", "I am looking for a gentle daily moisturizer."],
      ["Mild Facial Cleanser", "Sữa rửa mặt dịu nhẹ", "cream_tube", 960, "/ˈfeɪʃəl ˈklenzər/", "Could you recommend a cleanser for dry skin?"],
      ["Aloe Soothing Gel", "Gel lô hội làm dịu da", "cream_tube", 640, "/ˈæloʊ ˈsuːðɪŋ dʒel/", "This aloe gel feels very soothing."],
      ["Hydrating Serum", "Tinh chất cấp ẩm", "glass_bottle", 1680, "/ˈhaɪdreɪtɪŋ ˈsɪərəm/", "How should I apply this hydrating serum?"],
      ["Micellar Water", "Nước tẩy trang Micellar", "syrup_bottle", 880, "/maɪˈselər ˈwɔːtər/", "Where can I find micellar cleansing water?"],
      ["Repair Lip Balm", "Son dưỡng môi phục hồi", "cream_tube", 340, "/lɪp bɑːm/", "I need a moisturizing lip balm."],
      ["Calming Toner", "Nước cân bằng dịu da", "glass_bottle", 1090, "/ˈkɑːmɪŋ ˈtoʊnər/", "Is this calming toner alcohol-free?"],
      ["Sheet Mask Pack", "Mặt nạ dưỡng ẩm", "med_box", 720, "/ʃiːt mæsk/", "How many masks are in this box?"],
      ["Hand Repair Lotion", "Kem dưỡng da tay", "cream_tube", 480, "/hænd ˈloʊʃən/", "This hand lotion is not greasy at all."],
      ["UV Mist Spray", "Xịt chống nắng tiện lợi", "vitamin_bottle", 1180, "/juː viː mɪst/", "Can I use this UV spray outdoors?"],
      ["Barrier Night Cream", "Kem dưỡng đêm phục hồi", "cream_tube", 1540, "/naɪt kriːm/", "What does this skincare label mean?"],
    ],
    variants: ["Hydra", "Derma"],
  },
  {
    name: "Oral Care",
    accent: "#0D9488",
    band: "#E6FAF7",
    prescriptionOnly: false,
    bases: [
      ["Fresh Mint Toothpaste", "Kem đánh răng bạc hà", "cream_tube", 360, "/ˈtuːθpeɪst/", "Excuse me, where can I find toothpaste?"],
      ["Sensitive Toothpaste", "Kem đánh răng cho răng nhạy cảm", "cream_tube", 490, "/ˈsensətɪv ˈtuːθpeɪst/", "Do you have toothpaste for sensitive teeth?"],
      ["Ultra Soft Toothbrush", "Bàn chải lông siêu mềm", "med_box", 280, "/ˈtuːθbrʌʃ/", "I would like a soft-bristle toothbrush."],
      ["Fresh Mouthwash", "Nước súc miệng thơm mát", "syrup_bottle", 540, "/ˈmaʊθwɒʃ/", "Is this mouthwash alcohol-free?"],
      ["Mint Dental Floss", "Chỉ nha khoa bạc hà", "med_box", 310, "/ˈdentəl flɒs/", "Where do you keep the dental floss?"],
      ["Interdental Brushes", "Bàn chải kẽ răng", "med_box", 420, "/ˌɪntərˈdentəl brʌʃ/", "Which size interdental brush is best?"],
      ["Kids Berry Toothpaste", "Kem đánh răng trẻ em vị dâu", "cream_tube", 330, "/kɪdz ˈtuːθpeɪst/", "Do you sell children's toothpaste?"],
      ["Tongue Cleaner", "Dụng cụ vệ sinh lưỡi", "med_box", 260, "/tʌŋ ˈkliːnər/", "Where can I find a tongue cleaner?"],
      ["Breath Spray Mint", "Xịt thơm miệng bạc hà", "glass_bottle", 390, "/breθ spreɪ/", "How much does this breath spray cost?"],
      ["Travel Dental Kit", "Bộ bàn chải du lịch", "med_box", 450, "/ˈtrævəl ˈdentəl kɪt/", "This travel dental kit is very convenient."],
      ["Herbal Gum Paste", "Kem đánh răng thảo mộc", "cream_tube", 470, "/ˈhɜːrbəl peɪst/", "Is this herbal toothpaste mild?"],
      ["Floss Picks 50ct", "Tăm chỉ nha khoa hộp 50", "med_box", 340, "/flɒs pɪks/", "I will take one pack of floss picks."],
    ],
    variants: ["Cool", "Care"],
  },
  {
    name: "First Aid",
    accent: "#DC2626",
    band: "#FEEFEF",
    prescriptionOnly: false,
    bases: [
      ["Adhesive Bandages", "Băng cá nhân", "med_box", 280, "/ˈbændɪdʒɪz/", "Where are the waterproof adhesive bandages?"],
      ["Medical Paper Tape", "Băng keo y tế", "med_box", 240, "/ˈmedɪkəl teɪp/", "I need a roll of gentle medical tape."],
      ["Sterile Gauze Pads", "Gạc y tế vô trùng", "med_box", 350, "/ɡɔːz pædz/", "How many sterile gauze pads are in this box?"],
      ["Home First Aid Kit", "Bộ sơ cứu gia đình", "device_box", 1650, "/fɜːrst eɪd kɪt/", "Does this first aid kit include scissors and gauze?"],
      ["Medical Face Masks", "Khẩu trang y tế", "med_box", 390, "/feɪs mæsks/", "Could I get a box of 50 medical face masks?"],
      ["Nitrile Gloves", "Găng tay y tế Nitrile", "med_box", 680, "/ˈnaɪtraɪl ɡlʌvz/", "Do you have medium-size medical gloves?"],
      ["Saline Rinse Bottle", "Nước muối sinh lý", "syrup_bottle", 190, "/ˈseɪliːn rɪns/", "Where can I find saline solution?"],
      ["Elastic Support Wrap", "Băng thun cố định", "med_box", 420, "/ɪˈlæstɪk ræp/", "I need an elastic wrap for my ankle."],
      ["Alcohol Prep Pads", "Bông tẩm cồn sát khuẩn", "med_box", 290, "/ˈælkəhɒl pædz/", "Are these alcohol pads individually wrapped?"],
      ["Instant Cold Pack", "Túi chườm lạnh nhanh", "med_box", 360, "/koʊld pæk/", "How do you activate this cold pack?"],
      ["Cotton Ball Roll", "Bông gòn y tế", "med_box", 250, "/ˈkɒtən bɔːlz/", "Where is the sterile cotton wool?"],
      ["Travel Bandage Set", "Bộ băng dán du lịch", "med_box", 320, "/ˈbændɪdʒ set/", "This small bandage set fits in my backpack."],
    ],
    variants: ["Standard", "Pro"],
  },
  {
    name: "Medical Equipment",
    accent: "#1D4ED8",
    band: "#EBF2FF",
    prescriptionOnly: false,
    bases: [
      ["Digital Thermometer", "Nhiệt kế điện tử", "device_box", 1290, "/θərˈmɒmɪtər/", "How much does this thermometer cost?"],
      ["Blood Pressure Monitor", "Máy đo huyết áp điện tử", "device_box", 4850, "/blʌd ˈpreʃər ˈmɒnɪtər/", "Does this blood pressure monitor include batteries?"],
      ["Fingertip Oximeter", "Máy đo nồng độ oxy SpO2", "device_box", 2450, "/ɒkˈsɪmɪtər/", "Can you show me how this oximeter displays readings?"],
      ["Forehead Thermometer", "Nhiệt kế hồng ngoại trán", "device_box", 2950, "/ˈfɔːrhed θərˈmɒmɪtər/", "Is this forehead thermometer contactless?"],
      ["Compact Nebulizer", "Máy xông khí dung", "device_box", 4200, "/ˈnebjʊlaɪzər/", "What accessories come in the nebulizer box?"],
      ["Pill Organizer Box", "Hộp chia thuốc theo ngày", "med_box", 480, "/pɪl ˈɔːrɡənaɪzər/", "I need a seven-day pill organizer."],
      ["Cooling Gel Sheets", "Miếng dán hạ nhiệt", "med_box", 440, "/ˈkuːlɪŋ ʃiːts/", "Are these cooling gel sheets for adults or kids?"],
      ["Hot & Cold Compress", "Túi chườm nóng lạnh", "device_box", 790, "/ˈkɒmpres/", "Can this compress be reused?"],
      ["Digital Scale Mini", "Cân sức khỏe điện tử", "device_box", 2650, "/ˈdɪdʒɪtəl skeɪl/", "Does this scale measure in kilograms?"],
      ["Wrist Blood Monitor", "Máy đo huyết áp cổ tay", "device_box", 3900, "/rɪst ˈmɒnɪtər/", "Is the cuff adjustable on this monitor?"],
      ["Ear Thermometer Tips", "Đầu bọc nhiệt kế tai", "med_box", 520, "/θərˈmɒmɪtər tɪps/", "Do these covers fit standard thermometers?"],
      ["Reusable Ice Bag", "Túi chườm đá vải", "device_box", 650, "/aɪs bæɡ/", "Where can I find a reusable ice bag?"],
    ],
    variants: ["Home", "Clinic"],
  },
  {
    name: "Mother & Baby Care",
    accent: "#7C3AED",
    band: "#F3EEFF",
    prescriptionOnly: false,
    bases: [
      ["Gentle Baby Wipes", "Khăn ướt dịu nhẹ cho bé", "med_box", 380, "/ˈbeɪbi waɪps/", "Are these baby wipes unscented?"],
      ["Baby Soft Lotion", "Sữa dưỡng ẩm cho bé", "syrup_bottle", 860, "/ˈbeɪbi ˈloʊʃən/", "Is this baby lotion safe for sensitive skin?"],
      ["Soft Comfort Diapers", "Tã dán mềm mại cho bé", "device_box", 1590, "/ˈdaɪpərz/", "What diaper sizes do you have in stock?"],
      ["Tear-Free Baby Wash", "Sữa tắm gội không cay mắt", "syrup_bottle", 780, "/ˈbeɪbi wɒʃ/", "This baby wash is tear-free and mild."],
      ["Diaper Care Cream", "Kem chống hăm tã", "cream_tube", 690, "/ˈdaɪpər kriːm/", "Where can I find diaper rash cream?"],
      ["Baby Cotton Pads", "Bông lau mặt cho bé", "med_box", 340, "/ˈkɒtən pædz/", "I need soft cotton pads for my baby."],
      ["Nursing Care Pads", "Miếng lót thấm sữa", "med_box", 720, "/ˈnɜːrsɪŋ pædz/", "How many nursing pads are in each box?"],
      ["Baby Saline Drops", "Nước muối nhỏ mũi cho bé", "glass_bottle", 320, "/ˈseɪliːn drɒps/", "Do you have gentle saline drops for infants?"],
      ["Baby Powder Free", "Phấn rôm tinh bột ngô", "vitamin_bottle", 540, "/ˈbeɪbi ˈpaʊdər/", "Is this baby powder talc-free?"],
      ["Mom Stretch Cream", "Kem dưỡng da cho mẹ bầu", "cream_tube", 1450, "/stretʃ kriːm/", "Could you show me the mother care shelf?"],
      ["Bottle Cleanser Gel", "Nước rửa bình sữa", "syrup_bottle", 640, "/ˈbɒtəl ˈklenzər/", "Is this bottle cleanser plant-based?"],
      ["Baby Nail Clipper", "Bấm móng tay an toàn cho bé", "med_box", 410, "/neɪl ˈklɪpər/", "Where are the baby grooming items?"],
    ],
    variants: ["Pure", "Soft"],
  },
  {
    name: "Prescription Medicine",
    accent: "#0A369D",
    band: "#E3ECFF",
    prescriptionOnly: true,
    bases: [
      ["Rx Relief Pack A", "Thuốc kê đơn nhóm A (Mô phỏng)", "med_box", 0, "/prɪˈskrɪpʃən/", "Do I need a prescription for this?"],
      ["Rx Allergy Pack B", "Thuốc kê đơn nhóm B (Mô phỏng)", "blister_pack", 0, "/ˈælərdʒi pæk/", "Could I speak to a pharmacist about this prescription?"],
      ["Rx Cough Syrup C", "Siro kê đơn nhóm C (Mô phỏng)", "syrup_bottle", 0, "/kɒf ˈsɪrəp/", "What does this warning label mean?"],
      ["Rx Care Tablets D", "Viên nén kê đơn nhóm D (Mô phỏng)", "blister_pack", 0, "/ˈtæbləts/", "Please ask the pharmacist at the consultation counter."],
      ["Rx Dermal Tube E", "Kem bôi kê đơn nhóm E (Mô phỏng)", "cream_tube", 0, "/ˈdɜːrməl tjuːb/", "Is this ointment prescription-only?"],
      ["Rx Eye Drops F", "Thuốc nhỏ mắt kê đơn (Mô phỏng)", "glass_bottle", 0, "/aɪ drɒps/", "How should I store these drops safely?"],
      ["Rx Wellness Caps G", "Viên nang kê đơn nhóm G (Mô phỏng)", "vitamin_bottle", 0, "/ˈkæpsjuːlz/", "Can the pharmacist explain this label?"],
      ["Rx Clinic Pack H", "Hộp thuốc kê đơn nhóm H (Mô phỏng)", "med_box", 0, "/ˈklɪnɪk pæk/", "I have a prescription from my doctor."],
      ["Rx Nasal Mist I", "Xịt mũi kê đơn nhóm I (Mô phỏng)", "glass_bottle", 0, "/ˈneɪzəl mɪst/", "Do I need a doctor's note for this spray?"],
      ["Rx Throat Care J", "Viên ngậm kê đơn nhóm J (Mô phỏng)", "blister_pack", 0, "/θroʊt keər/", "I have a headache and a sore throat."],
      ["Rx Recovery Pack K", "Thuốc kê đơn nhóm K (Mô phỏng)", "med_box", 0, "/rɪˈkʌvəri pæk/", "Where is the prescription pickup counter?"],
      ["Rx Pharmacy Vial L", "Lọ thuốc kê đơn nhóm L (Mô phỏng)", "vitamin_bottle", 0, "/ˈvaɪəl/", "Could the pharmacist check my prescription?"],
    ],
    variants: ["Rx-1", "Rx-2"],
  },
];

const catalog = [];
let idx = 0;
for (const dept of DEPARTMENTS) {
  for (const [vIdx, variant] of dept.variants.entries()) {
    for (const [title, vi, family, price, ipa, sentence] of dept.bases) {
      const col = idx % 16;
      const row = Math.floor(idx / 16);
      catalog.push({
        id: idx,
        sku: `LC-${String(idx + 1).padStart(3, "0")}`,
        title: `${title} (${variant})`,
        vi: `${vi} (${variant})`,
        category: dept.name,
        family,
        price: dept.prescriptionOnly ? 0 : price + vIdx * 60,
        ipa,
        sentence,
        accent: dept.accent,
        band: dept.band,
        prescriptionOnly: dept.prescriptionOnly,
        cellX: col,
        cellY: row,
      });
      idx++;
    }
  }
}

writeFileSync(catalogOutPath, JSON.stringify(catalog, null, 2) + "\n");
console.log(`Generated ${catalog.length} pharmacy SKUs -> ${catalogOutPath}`);

// ===========================================================================
// Build HTML templates for high-res Long Chau interior textures & 192-SKU atlas
// ===========================================================================
const mainWallHtml = `
<div style="width:2048px;height:512px;background:linear-gradient(135deg,#0A369D 0%,#1250DC 55%,#1E63EC 100%);display:flex;align-items:center;justify-content:space-between;padding:0 90px;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;position:relative;overflow:hidden;border-bottom:14px solid #91CAFF;">
  <div style="display:flex;align-items:center;gap:44px;">
    <img src="${logoUri}" style="height:260px;width:auto;display:block;filter:drop-shadow(0 6px 18px rgba(0,12,48,0.28));" />
    <div style="width:4px;height:210px;background:rgba(255,255,255,0.35);"></div>
    <div style="color:#FFFFFF;">
      <div style="font-size:56px;font-weight:900;letter-spacing:4px;">FPT LONG CHAU PHARMACY</div>
      <div style="font-size:28px;font-weight:700;letter-spacing:6px;color:#CFE4FF;margin-top:14px;">PHARMACIST CONSULTATION · PRESCRIPTIONS · HEALTHCARE</div>
    </div>
  </div>
</div>`;

const consultationHeaderHtml = `
<div style="width:2048px;height:256px;background:#1250DC;display:grid;grid-template-columns:1fr 1fr 1fr;align-items:center;font-family:'Segoe UI',Arial,sans-serif;border-bottom:10px solid #FFFFFF;box-sizing:border-box;">
  <div style="text-align:center;border-right:4px solid rgba(255,255,255,0.35);padding:16px;">
    <div style="color:#91CAFF;font-size:22px;font-weight:700;letter-spacing:4px;">STATION 01</div>
    <div style="color:#FFFFFF;font-size:44px;font-weight:900;letter-spacing:3px;margin-top:6px;">PHARMACIST CONSULTATION</div>
  </div>
  <div style="text-align:center;border-right:4px solid rgba(255,255,255,0.35);padding:16px;">
    <div style="color:#91CAFF;font-size:22px;font-weight:700;letter-spacing:4px;">STATION 02</div>
    <div style="color:#FFFFFF;font-size:44px;font-weight:900;letter-spacing:3px;margin-top:6px;">PRESCRIPTIONS</div>
  </div>
  <div style="text-align:center;padding:16px;">
    <div style="color:#91CAFF;font-size:22px;font-weight:700;letter-spacing:4px;">STATION 03</div>
    <div style="color:#FFFFFF;font-size:44px;font-weight:900;letter-spacing:3px;margin-top:6px;">CUSTOMER SERVICE</div>
  </div>
</div>`;

const checkoutHeaderHtml = `
<div style="width:1024px;height:256px;background:linear-gradient(90deg,#0A369D 0%,#1250DC 100%);display:flex;align-items:center;justify-content:space-between;padding:0 54px;box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;border-bottom:10px solid #91CAFF;">
  <img src="${logoUri}" style="height:120px;width:auto;display:block;" />
  <div style="text-align:right;color:#FFFFFF;">
    <div style="font-size:56px;font-weight:900;letter-spacing:5px;">CHECKOUT</div>
    <div style="font-size:24px;font-weight:700;letter-spacing:4px;color:#CFE4FF;margin-top:6px;">CASH · CARD · RECEIPT</div>
  </div>
</div>`;

const queueDisplayHtml = `
<div style="width:512px;height:256px;background:#081633;border:8px solid #1250DC;box-sizing:border-box;padding:20px 26px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;color:#FFFFFF;">
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #1E3A7A;padding-bottom:10px;">
    <span style="color:#91CAFF;font-size:20px;font-weight:800;letter-spacing:3px;">QUEUE DISPLAY</span>
    <span style="color:#51B848;font-size:18px;font-weight:800;">● OPEN</span>
  </div>
  <div style="display:flex;justify-content:space-between;align-items:baseline;">
    <div>
      <div style="color:#91CAFF;font-size:16px;font-weight:700;letter-spacing:2px;">NOW SERVING</div>
      <div style="color:#FFFFFF;font-size:66px;font-weight:900;letter-spacing:4px;line-height:1;">A042</div>
    </div>
    <div style="text-align:right;">
      <div style="color:#F37021;font-size:26px;font-weight:800;">COUNTER 01</div>
      <div style="color:#CFE4FF;font-size:20px;font-weight:600;margin-top:6px;">NEXT: A043</div>
    </div>
  </div>
  <div style="color:#91CAFF;font-size:16px;font-weight:600;letter-spacing:2px;">PLEASE WAIT FOR YOUR NUMBER · CONSULTATION</div>
</div>`;

const healthPostersHtml = `
<div style="width:1024px;height:512px;background:#FFFFFF;border:12px solid #1250DC;box-sizing:border-box;padding:34px 44px;font-family:'Segoe UI',Arial,sans-serif;display:flex;flex-direction:column;justify-content:space-between;">
  <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:4px solid #E8F1FF;padding-bottom:18px;">
    <div style="background:#1250DC;padding:10px 22px;border-radius:10px;">
      <img src="${logoUri}" style="height:64px;width:auto;display:block;" />
    </div>
    <div style="text-align:right;">
      <div style="color:#1250DC;font-size:32px;font-weight:900;letter-spacing:2px;">HEALTH &amp; ENGLISH GUIDE</div>
      <div style="color:#475569;font-size:20px;font-weight:700;">EVERYDAY PHARMACY VOCABULARY</div>
    </div>
  </div>
  <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:22px;">
    <div style="background:#EFF6FF;border-left:8px solid #1250DC;padding:20px;border-radius:8px;">
      <div style="color:#1250DC;font-size:22px;font-weight:900;">HYDRATION</div>
      <div style="color:#1E293B;font-size:18px;font-weight:600;margin-top:8px;">Drink plenty of water &amp; check electrolytes daily.</div>
    </div>
    <div style="background:#F0FDF4;border-left:8px solid #51B848;padding:20px;border-radius:8px;">
      <div style="color:#15803D;font-size:22px;font-weight:900;">SUN CARE</div>
      <div style="color:#1E293B;font-size:18px;font-weight:600;margin-top:8px;">Apply SPF50+ sunscreen before outdoor activities.</div>
    </div>
    <div style="background:#FFF7ED;border-left:8px solid #F37021;padding:20px;border-radius:8px;">
      <div style="color:#C2410C;font-size:22px;font-weight:900;">ASK STAFF</div>
      <div style="color:#1E293B;font-size:18px;font-weight:600;margin-top:8px;">"Could I speak to a pharmacist, please?"</div>
    </div>
  </div>
  <div style="color:#64748B;font-size:18px;font-weight:700;letter-spacing:2px;text-align:center;">
    EDUCATIONAL ENGLISH SIMULATION · PRESS [E] TO INSPECT PRODUCTS OR TALK TO STAFF
  </div>
</div>`;

const shoppingBagHtml = `
<div style="width:512px;height:512px;background:#FFFFFF;border-top:56px solid #1250DC;border-bottom:44px solid #0A369D;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:24px;font-family:'Segoe UI',Arial,sans-serif;">
  <div style="background:#1250DC;padding:24px 36px;border-radius:16px;">
    <img src="${logoUri}" style="height:120px;width:auto;display:block;" />
  </div>
  <div style="color:#0A369D;font-size:28px;font-weight:900;letter-spacing:3px;">LONG CHAU PHARMACY</div>
  <div style="color:#64748B;font-size:18px;font-weight:700;letter-spacing:2px;">TRUSTED HEALTHCARE</div>
</div>`;

const uniformBadgeHtml = `
<div style="width:256px;height:256px;background:#1250DC;border:8px solid #FFFFFF;border-radius:20px;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:18px;font-family:'Segoe UI',Arial,sans-serif;">
  <img src="${logoUri}" style="width:190px;height:auto;display:block;" />
  <div style="color:#FFFFFF;font-size:20px;font-weight:900;letter-spacing:2px;">PHARMACIST</div>
</div>`;

const ceramicTileSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" fill="#F4F7FB"/>
  <rect x="2" y="2" width="252" height="252" fill="#FAFCFF"/>
  <rect x="258" y="2" width="252" height="252" fill="#F6F9FD"/>
  <rect x="2" y="258" width="252" height="252" fill="#F6F9FD"/>
  <rect x="258" y="258" width="252" height="252" fill="#FAFCFF"/>
  <g stroke="#DCE4EF" stroke-width="4">
    <line x1="0" y1="0" x2="512" y2="0"/>
    <line x1="0" y1="256" x2="512" y2="256"/>
    <line x1="0" y1="0" x2="0" y2="512"/>
    <line x1="256" y1="0" x2="256" y2="512"/>
  </g>
</svg>`;

// 16 x 12 = 192 packaging cells (each cell 128x128 => 2048x1536 atlas)
const atlasCells = catalog
  .map((item) => {
    const shortName = item.title.replace(/\s*\(.*\)$/, "");
    const variant = item.title.match(/\((.*)\)$/)?.[1] ?? "";
    const tag = item.prescriptionOnly ? "Rx" : item.sku.slice(3);
    return `<div style="width:128px;height:128px;box-sizing:border-box;background:#FFFFFF;border:2px solid #D8E2EE;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;position:relative;">
      <div style="height:26px;background:${item.accent};color:#FFFFFF;display:flex;align-items:center;justify-content:space-between;padding:0 6px;font-size:9px;font-weight:900;letter-spacing:0.6px;">
        <span>LC CARE</span>
        <span>${tag}</span>
      </div>
      <div style="flex:1;background:${item.band};padding:6px;display:flex;flex-direction:column;justify-content:center;gap:3px;">
        <div style="color:#0F172A;font-size:12px;font-weight:900;line-height:1.1;word-break:break-word;">${shortName}</div>
        <div style="color:${item.accent};font-size:9px;font-weight:800;letter-spacing:0.5px;">${variant.toUpperCase()}</div>
      </div>
      <div style="height:22px;background:#FFFFFF;border-top:2px solid ${item.accent};display:flex;align-items:center;justify-content:space-between;padding:0 6px;font-size:8px;font-weight:700;color:#475569;">
        <span>${item.category.split(" ")[0].toUpperCase()}</span>
        <span>||||||</span>
      </div>
    </div>`;
  })
  .join("");

const productAtlasHtml = `
<div style="width:2048px;height:1536px;display:grid;grid-template-columns:repeat(16,128px);grid-template-rows:repeat(12,128px);font-family:'Segoe UI',Arial,sans-serif;background:#FFFFFF;">
  ${atlasCells}
</div>`;

const jobs = [
  { html: mainWallHtml, w: 2048, h: 512, name: "interior-main-wall.png" },
  { html: consultationHeaderHtml, w: 2048, h: 256, name: "consultation-header.png" },
  { html: checkoutHeaderHtml, w: 1024, h: 256, name: "checkout-header.png" },
  { html: queueDisplayHtml, w: 512, h: 256, name: "queue-display.png" },
  { html: healthPostersHtml, w: 1024, h: 512, name: "health-posters.png" },
  { html: shoppingBagHtml, w: 512, h: 512, name: "shopping-bag.png" },
  { html: uniformBadgeHtml, w: 256, h: 256, name: "staff-uniform-badge.png" },
  { html: ceramicTileSvg, w: 512, h: 512, name: "ceramic-tile.png" },
  { html: productAtlasHtml, w: 2048, h: 1536, name: "product-atlas.png" },
];

const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  for (const job of jobs) {
    await page.setViewportSize({ width: job.w, height: job.h });
    await page.setContent(
      `<!doctype html><html><body style="margin:0;padding:0;overflow:hidden;">${job.html}</body></html>`,
      { waitUntil: "load" },
    );
    const png = await page.screenshot({ type: "png" });
    writeFileSync(path.join(texDir, job.name), png);
    writeFileSync(path.join(pubTexDir, job.name), png);
    console.log(`Rendered ${job.name} (${job.w}x${job.h}, ${(png.length / 1024).toFixed(1)}KB)`);
  }
} finally {
  await browser.close();
}
