package com.lingolife.backend.npc.config;

import com.lingolife.backend.npc.service.NpcBootstrapService;
import com.lingolife.backend.npc.service.NpcSimulationService;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(4)
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.bootstrap.enabled", havingValue = "true", matchIfMissing = true)
public class NpcBootstrapRunner implements ApplicationRunner {

  private static final Logger LOG = LoggerFactory.getLogger(NpcBootstrapRunner.class);

  private final NpcBootstrapService npcBootstrapService;

  private final NpcSimulationService npcSimulationService;

  @Override
  public void run(ApplicationArguments args) {
    npcBootstrapService.seedConfiguredNpcs();
    npcSimulationService.initialize();
    LOG.info(
        "Verified NPC roles, scene spawn points, sidewalk waypoints, movement state, and cafe business knowledge");
  }
}
