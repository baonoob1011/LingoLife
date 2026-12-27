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

  private final AvatarRepository avatarRepository;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    List<AvatarSeed> defaults =
        List.of(
            new AvatarSeed(
                "EXPLORER_CLASSIC",
                "Maple Explorer",
                "Warm cozy casual outfit for strolling down Maple Street.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "MAPLE_BARISTA",
                "Juniper Barista",
                "Coffee-shop inspired outfit with warm espresso tones.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "CITY_STUDENT",
                "Campus Learner",
                "Everyday student style ready for English conversations.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "PARK_RUNNER",
                "Park Stroller",
                "Breezy athletic look built for Jardin Royal Park.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "CINEMA_BUFF",
                "Evening Cinephile",
                "Smart casual look for movie nights at CGV Cinema.",
                "/assets/3d/resident.glb",
                null),
            new AvatarSeed(
                "GARDEN_ARTIST",
                "Street Artist",
                "Creative pastel palette for downtown Maple City.",
                "/assets/3d/resident.glb",
                null));

    for (AvatarSeed seed : defaults) {
      avatarRepository
          .findByCode(seed.code())
          .orElseGet(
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

    LOG.info("Verified default 3D avatars bootstrap data");
  }

  private record AvatarSeed(
      String code, String name, String description, String modelUrl, String thumbnailUrl) {}
}
