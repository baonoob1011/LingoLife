package com.lingolife.backend.provisioning.service.impl;

import com.lingolife.backend.avatar.entity.Avatar;
import com.lingolife.backend.avatar.repository.AvatarRepository;
import com.lingolife.backend.checkpoint.entity.PlayerCheckpoint;
import com.lingolife.backend.checkpoint.mapper.PlayerCheckpointMapper;
import com.lingolife.backend.checkpoint.repository.PlayerCheckpointRepository;
import com.lingolife.backend.common.enums.EnglishLevel;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.player.entity.PlayerSettings;
import com.lingolife.backend.player.mapper.PlayerSettingsMapper;
import com.lingolife.backend.player.repository.PlayerSettingsRepository;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.profile.mapper.PlayerProfileMapper;
import com.lingolife.backend.profile.repository.PlayerProfileRepository;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.role.config.RbacBootstrapRunner;
import com.lingolife.backend.role.entity.Role;
import com.lingolife.backend.role.repository.RoleRepository;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.UserPermissionService;
import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import com.lingolife.backend.world.service.WorldCatalogService;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;

@Service
@RequiredArgsConstructor
public class PlayerProvisioningServiceImpl implements PlayerProvisioningService {

  private static final Logger LOG = LoggerFactory.getLogger(PlayerProvisioningServiceImpl.class);

  private final UserRepository userRepository;

  private final RoleRepository roleRepository;

  private final AvatarRepository avatarRepository;

  private final PlayerProfileRepository playerProfileRepository;

  private final PlayerSettingsRepository playerSettingsRepository;

  private final PlayerCheckpointRepository playerCheckpointRepository;

  private final PlayerProfileMapper playerProfileMapper;

  private final PlayerSettingsMapper playerSettingsMapper;

  private final PlayerCheckpointMapper playerCheckpointMapper;

  private final WorldCatalogService worldCatalogService;

  private final UserPermissionService userPermissionService;

  private final PlatformTransactionManager transactionManager;

  @Override
  public PlayerBootstrapResponse provisionOrLoad(
      String cognitoSub, String email, String displayName) {
    if (cognitoSub == null || cognitoSub.isBlank()) {
      throw new AppException(ErrorCode.UNAUTHORIZED);
    }
    String normalizedSub = cognitoSub.trim();
    String normalizedEmail =
        (email == null || email.isBlank()) ? normalizedSub + "@cognito.local" : email.trim();
    String normalizedName = deriveDisplayName(displayName, normalizedEmail);

    RuntimeException lastFailure = null;
    for (int attempt = 0; attempt < 4; attempt++) {
      try {
        return executeInNewTransaction(
            () -> doProvisionOrLoad(normalizedSub, normalizedEmail, normalizedName));
      } catch (DataIntegrityViolationException | ObjectOptimisticLockingFailureException ex) {
        lastFailure = ex;
        LOG.info(
            "Concurrent provisioning conflict for sub={} (attempt {}), reconciling",
            normalizedSub,
            attempt + 1);
      }
    }
    throw lastFailure;
  }

  private PlayerBootstrapResponse executeInNewTransaction(
      Supplier<PlayerBootstrapResponse> action) {
    TransactionTemplate template = new TransactionTemplate(transactionManager);
    template.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    return template.execute(status -> action.get());
  }

  private PlayerBootstrapResponse doProvisionOrLoad(
      String cognitoSub, String email, String displayName) {
    boolean rolesChanged = false;
    User user =
        userRepository
            .findByCognitoSub(cognitoSub)
            .orElseGet(
                () ->
                    userRepository.saveAndFlush(
                        User.builder()
                            .cognitoSub(cognitoSub)
                            .email(email)
                            .displayName(displayName)
                            .build()));

    if (!email.endsWith("@cognito.local") && !email.equals(user.getEmail())) {
      user.setEmail(email.trim());
    }
    if (user.getDisplayName() == null || user.getDisplayName().isBlank()) {
      if (displayName != null && !displayName.isBlank()) {
        user.setDisplayName(displayName.trim());
      }
    }
    user.setLastLoginAt(Instant.now());

    if (user.getRoles().isEmpty()) {
      Role playerRole =
          roleRepository
              .findByCode(RbacBootstrapRunner.ROLE_PLAYER)
              .orElseThrow(() -> new AppException(ErrorCode.REGISTRATION_ROLE_MISSING));
      var roles = new HashSet<>(user.getRoles());
      roles.add(playerRole);
      user.setRoles(roles);
      rolesChanged = true;
    }
    user = userRepository.saveAndFlush(user);
    if (rolesChanged) {
      userPermissionService.evictUserPermissions(user.getId());
    }

    User savedUser = user;
    PlayerProfile profile =
        playerProfileRepository
            .findByUserId(savedUser.getId())
            .orElseGet(
                () -> {
                  Avatar defaultAvatar = resolveDefaultAvatar();
                  return playerProfileRepository.saveAndFlush(
                      PlayerProfile.builder()
                          .user(savedUser)
                          .characterName(savedUser.getDisplayName())
                          .englishLevel(EnglishLevel.A1)
                          .avatar(defaultAvatar)
                          .build());
                });

    if (profile.getAvatar() == null) {
      profile.setAvatar(resolveDefaultAvatar());
      profile = playerProfileRepository.saveAndFlush(profile);
    }

    PlayerProfile savedProfile = profile;
    PlayerSettings settings =
        playerSettingsRepository
            .findByPlayerId(savedProfile.getId())
            .orElseGet(
                () ->
                    playerSettingsRepository.saveAndFlush(
                        PlayerSettings.builder().player(savedProfile).build()));

    PlayerCheckpoint checkpoint =
        playerCheckpointRepository
            .findByPlayerId(savedProfile.getId())
            .orElseGet(
                () -> {
                  SpawnPointResponse spawn = worldCatalogService.resolveDefaultPlayerEntrySpawn();
                  return playerCheckpointRepository.saveAndFlush(
                      PlayerCheckpoint.builder()
                          .player(savedProfile)
                          .sceneId(spawn.sceneId())
                          .positionX(spawn.posX())
                          .positionY(spawn.posY())
                          .positionZ(spawn.posZ())
                          .rotationY(spawn.rotY())
                          .build());
                });

    String sceneCode =
        worldCatalogService
            .findActiveSceneById(checkpoint.getSceneId())
            .map(SceneResponse::code)
            .orElseGet(() -> worldCatalogService.resolveDefaultPlayerEntrySpawn().sceneCode());

    List<String> roles = userPermissionService.getActiveRoleCodes(savedUser.getId());
    List<String> permissions = userPermissionService.getEffectivePermissionCodes(savedUser.getId());

    return new PlayerBootstrapResponse(
        savedUser.getId(),
        savedUser.getEmail(),
        savedUser.getDisplayName(),
        roles,
        permissions,
        playerProfileMapper.toResponse(savedProfile),
        playerSettingsMapper.toResponse(settings),
        playerCheckpointMapper.toResponse(checkpoint, sceneCode));
  }

  private Avatar resolveDefaultAvatar() {
    List<Avatar> activeAvatars = avatarRepository.findAllByActiveTrueOrderByIdAsc();
    if (activeAvatars.isEmpty()) {
      throw new AppException(ErrorCode.AVATAR_NOT_FOUND);
    }
    return activeAvatars.getFirst();
  }

  private static String deriveDisplayName(String displayName, String email) {
    if (displayName != null && !displayName.isBlank()) {
      return displayName.trim();
    }
    int atIdx = email.indexOf('@');
    String prefix = atIdx > 0 ? email.substring(0, atIdx) : email;
    String cleaned = prefix.replaceAll("[^A-Za-z0-9_ .-]", "").trim();
    return cleaned.isEmpty() ? "Player" : cleaned.substring(0, Math.min(cleaned.length(), 40));
  }
}
