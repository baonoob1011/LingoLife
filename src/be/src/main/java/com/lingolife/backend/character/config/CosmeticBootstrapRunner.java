package com.lingolife.backend.character.config;

import com.lingolife.backend.character.entity.CosmeticItem;
import com.lingolife.backend.character.enums.CosmeticSlot;
import com.lingolife.backend.character.repository.CosmeticItemRepository;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(2)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class CosmeticBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(CosmeticBootstrapRunner.class);

  private final CosmeticItemRepository cosmeticItemRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    List<CosmeticSeed> seeds =
        List.of(
            // HAIR (3 Male + 3 Female)
            new CosmeticSeed(
                "HAIR_SHORT_CLASSIC", "Classic Short", CosmeticSlot.HAIR, "hair:short:#2b211b"),
            new CosmeticSeed(
                "HAIR_QUIFF_BROWN", "Warm Quiff", CosmeticSlot.HAIR, "hair:quiff:#4b2e1e"),
            new CosmeticSeed(
                "HAIR_SPIKY_BLACK", "Street Spiky", CosmeticSlot.HAIR, "hair:spiky:#18181b"),
            new CosmeticSeed(
                "HAIR_LONG_DARK", "Long Flowing", CosmeticSlot.HAIR, "hair:long:#2e1f1b"),
            new CosmeticSeed(
                "HAIR_PONYTAIL_CHESTNUT",
                "Chestnut Ponytail",
                CosmeticSlot.HAIR,
                "hair:ponytail:#5b3524"),
            new CosmeticSeed(
                "HAIR_BOB_AUBURN", "Chic Bob Cut", CosmeticSlot.HAIR, "hair:bob:#7c3f23"),
            // TOP
            new CosmeticSeed(
                "TOP_TERRACOTTA", "Terracotta Jacket", CosmeticSlot.TOP, "top:jacket:#ef7141"),
            new CosmeticSeed(
                "TOP_ESPRESSO", "Espresso Shirt", CosmeticSlot.TOP, "top:shirt:#8b5a3c"),
            new CosmeticSeed(
                "TOP_COBALT_HOODIE", "Cobalt Hoodie", CosmeticSlot.TOP, "top:hoodie:#3b82f6"),
            new CosmeticSeed(
                "TOP_EMERALD_TEE", "Emerald Sport Tee", CosmeticSlot.TOP, "top:tee:#10b981"),
            new CosmeticSeed(
                "TOP_PLUM_CARDIGAN", "Plum Cardigan", CosmeticSlot.TOP, "top:cardigan:#9333ea"),
            new CosmeticSeed(
                "TOP_ROSE_BLOUSE", "Rose Pastel Blouse", CosmeticSlot.TOP, "top:blouse:#ec4899"),
            // BOTTOM
            new CosmeticSeed(
                "BOTTOM_INDIGO_JEANS", "Indigo Jeans", CosmeticSlot.BOTTOM, "bottom:jeans:#26344a"),
            new CosmeticSeed(
                "BOTTOM_CHARCOAL",
                "Charcoal Trousers",
                CosmeticSlot.BOTTOM,
                "bottom:trousers:#27272a"),
            new CosmeticSeed(
                "BOTTOM_SLATE_JOGGER",
                "Slate Joggers",
                CosmeticSlot.BOTTOM,
                "bottom:jogger:#475569"),
            new CosmeticSeed(
                "BOTTOM_CREAM_CHINO", "Cream Chinos", CosmeticSlot.BOTTOM, "bottom:chino:#cbbba0"),
            // SHOES
            new CosmeticSeed(
                "SHOES_WHITE_SNEAKER",
                "White Sneakers",
                CosmeticSlot.SHOES,
                "shoes:sneaker:#f1f5f9"),
            new CosmeticSeed(
                "SHOES_DARK_LOAFER", "Dark Loafers", CosmeticSlot.SHOES, "shoes:loafer:#1e293b"),
            new CosmeticSeed(
                "SHOES_TAN_BOOT", "Tan Leather Boots", CosmeticSlot.SHOES, "shoes:boot:#92400e"),
            new CosmeticSeed(
                "SHOES_ROSE_RUNNER", "Rose Runners", CosmeticSlot.SHOES, "shoes:runner:#f472b6"),
            // ACCESSORY
            new CosmeticSeed("ACC_NONE", "None", CosmeticSlot.ACCESSORY, "acc:none:none"),
            new CosmeticSeed(
                "ACC_GLASSES", "Classic Glasses", CosmeticSlot.ACCESSORY, "acc:glasses:#1f2937"),
            new CosmeticSeed(
                "ACC_SUNGLASSES", "Sunglasses", CosmeticSlot.ACCESSORY, "acc:sunglasses:#0f172a"),
            new CosmeticSeed(
                "ACC_HEADBAND", "Style Headband", CosmeticSlot.ACCESSORY, "acc:headband:#f43f5e"));

    for (CosmeticSeed seed : seeds) {
      cosmeticItemRepository
          .findByCode(seed.code())
          .orElseGet(
              () ->
                  cosmeticItemRepository.save(
                      CosmeticItem.builder()
                          .code(seed.code())
                          .name(seed.name())
                          .slot(seed.slot())
                          .assetKey(seed.assetKey())
                          .build()));
    }

    LOG.info("Verified character cosmetic items bootstrap data ({} items)", seeds.size());
  }

  private record CosmeticSeed(String code, String name, CosmeticSlot slot, String assetKey) {}
}
