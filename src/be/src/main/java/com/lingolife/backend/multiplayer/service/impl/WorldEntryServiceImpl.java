package com.lingolife.backend.multiplayer.service.impl;

import com.lingolife.backend.avatar.dto.response.AvatarResponse;
import com.lingolife.backend.checkpoint.dto.response.PlayerCheckpointResponse;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import com.lingolife.backend.multiplayer.dto.response.WorldEnterResponse;
import com.lingolife.backend.multiplayer.service.WorldEntryService;
import com.lingolife.backend.multiplayer.ws.WsTicketService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;
import com.lingolife.backend.provisioning.service.PlayerProvisioningService;
import com.lingolife.backend.user.service.CurrentUserService;
import com.lingolife.backend.world.domain.SceneBounds;
import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.dto.response.SpawnPointResponse;
import com.lingolife.backend.world.dto.response.WorldTimeResponse;
import com.lingolife.backend.world.service.WorldCatalogService;
import com.lingolife.backend.world.service.WorldTimeService;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.server.autoconfigure.ServerProperties;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class WorldEntryServiceImpl implements WorldEntryService {

  private static final String WS_WORLD_PATH = "/ws/world";

  private final PlayerProvisioningService provisioningService;

  private final WorldCatalogService worldCatalogService;

  private final WorldTimeService worldTimeService;

  private final WsTicketService wsTicketService;

  private final MultiplayerProperties properties;

  private final CurrentUserService currentUserService;

  private final ServerProperties serverProperties;

  @Override
  public WorldEnterResponse enterWorld() {
    Jwt jwt = currentUserService.requireCurrentJwt();
    PlayerBootstrapResponse bootstrap =
        provisioningService.provisionOrLoad(
            jwt.getSubject(), jwt.getClaimAsString("email"), jwt.getClaimAsString("name"));

    if (!bootstrap.permissions().contains(PermissionCodes.WORLD_ENTER)) {
      throw new AppException(ErrorCode.FORBIDDEN);
    }

    PlayerCheckpointResponse checkpoint = bootstrap.checkpoint();
    Optional<SceneResponse> savedScene =
        checkpoint == null
            ? Optional.empty()
            : worldCatalogService.findActiveSceneById(checkpoint.sceneId());

    Long worldId;
    Long sceneId;
    String sceneCode;
    double x;
    double y;
    double z;
    double rotY;

    if (savedScene.isPresent()
        && checkpoint != null
        && SceneBounds.from(savedScene.get())
            .contains(checkpoint.positionX(), checkpoint.positionY(), checkpoint.positionZ())) {
      SceneResponse scene = savedScene.get();
      worldId = scene.worldId();
      sceneId = scene.id();
      sceneCode = scene.code();
      x = checkpoint.positionX();
      y = checkpoint.positionY();
      z = checkpoint.positionZ();
      rotY = Double.isFinite(checkpoint.rotationY()) ? checkpoint.rotationY() : 0.0;
    } else {
      SpawnPointResponse fallback = worldCatalogService.resolveDefaultPlayerEntrySpawn();
      worldId = fallback.worldId();
      sceneId = fallback.sceneId();
      sceneCode = fallback.sceneCode();
      x = fallback.posX();
      y = fallback.posY();
      z = fallback.posZ();
      rotY = fallback.rotY();
    }

    AvatarResponse avatar = bootstrap.profile().avatar();
    String avatarCode = avatar != null ? avatar.code() : "EXPLORER_CLASSIC";
    String avatarModelUrl = avatar != null ? avatar.modelUrl() : "/assets/3d/resident.glb";

    String ticket =
        wsTicketService.issueTicket(
            bootstrap.userId(),
            bootstrap.profile().id(),
            bootstrap.profile().characterName(),
            avatarCode,
            avatarModelUrl,
            worldId,
            sceneId,
            sceneCode,
            x,
            y,
            z,
            rotY);

    WorldTimeResponse worldTime = worldTimeService.getWorldTime(worldId);

    return new WorldEnterResponse(
        ticket,
        resolveWsWorldPath(),
        bootstrap.profile().id(),
        worldId,
        sceneId,
        sceneCode,
        x,
        y,
        z,
        rotY,
        bootstrap.profile().characterName(),
        avatarCode,
        avatarModelUrl,
        properties.simulationTps(),
        properties.snapshotHz(),
        worldTime.dayCycleEpochMs(),
        worldTime.dayCycleDurationSeconds(),
        worldTime.serverTimeMs());
  }

  private String resolveWsWorldPath() {
    String contextPath = serverProperties.getServlet().getContextPath();
    if (contextPath == null || contextPath.isBlank() || "/".equals(contextPath)) {
      return WS_WORLD_PATH;
    }
    String normalized =
        contextPath.endsWith("/")
            ? contextPath.substring(0, contextPath.length() - 1)
            : contextPath;
    return normalized + WS_WORLD_PATH;
  }
}
