package com.lingolife.backend.avatar.config;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.repository.AvatarRepository;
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
public class AvatarBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(AvatarBootstrapRunner.class);

  private static final String LEGACY_PLACEHOLDER_MODEL_URL = "/assets/3d/resident.glb";

  private final AvatarRepository avatarRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    List<AvatarSeed> defaults =
        List.of(
            new AvatarSeed(
                "EXPLORER_CLASSIC",
                "Emma · Curious Learner",
                "Female · Curious learner with chestnut bob, gold star clip, navy vest, pleated skirt & leather satchel.",
                "/assets/3d/avatars/emma.glb",
                "/assets/avatars/emma.webp"),
            new AvatarSeed(
                "MAPLE_BARISTA",
                "Noah · Juniper Barista",
                "Male · Coffee-shop inspired espresso shirt and dark trousers.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "CITY_STUDENT",
                "Ethan · Campus Learner",
                "Male · Crisp cobalt hoodie ready for everyday English conversations.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "PARK_RUNNER",
                "Lucas · Park Runner",
                "Male · Breezy emerald athletic tee built for Jardin Royal Park.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "CINEMA_BUFF",
                "Chloe · Evening Cinephile",
                "Female · Stylish plum cardigan with long dark hair for movie nights.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "GARDEN_ARTIST",
                "Mia · Street Artist",
                "Female · Sunny ochre artist top with shoulder-length auburn hair.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "MAPLE_BLOOM",
                "Hannah · Maple Blossom",
                "Female · Soft rose blouse with chestnut ponytail for cozy cafe chats.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "CITY_CHIC",
                "Sofia · Downtown Chic",
                "Female · Mint-teal smart blazer with sleek bob cut for city life.",
                "/assets/3d/resident.glb",
                null));

    for (AvatarSeed seed : defaults) {
      avatarRepository
          .findByCode(seed.code())
          .ifPresentOrElse(
              existing -> {
                if (shouldUpgradeLegacySeed(existing, seed)) {
                  existing.setName(seed.name());
                  existing.setDescription(seed.description());
                  existing.setModelUrl(seed.modelUrl());
                  existing.setThumbnailUrl(seed.thumbnailUrl());
                  avatarRepository.save(existing);
                }
              },
              () ->
                  avatarRepository.save(
                      Avatar.builder()
                          .code(seed.code())
                          .name(seed.name())
                          .description(seed.description())
                          .modelUrl(seed.modelUrl())
                          .thumbnailUrl(seed.thumbnailUrl())
                          .build()));
    }

    LOG.info("Verified default 3D avatars bootstrap data (8 Male & Female characters)");
  }

  private boolean shouldUpgradeLegacySeed(Avatar existing, AvatarSeed seed) {
    return seed.thumbnailUrl() != null
        && LEGACY_PLACEHOLDER_MODEL_URL.equals(existing.getModelUrl())
        && existing.getThumbnailUrl() == null;
  }

  private record AvatarSeed(
      String code, String name, String description, String modelUrl, String thumbnailUrl) {}
}
