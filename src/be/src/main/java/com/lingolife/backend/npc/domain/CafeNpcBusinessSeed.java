package com.lingolife.backend.npc.domain;

import com.lingolife.backend.common.enums.DataVerificationStatus;
import com.lingolife.backend.npc.domain.NpcCatalogSeed.RoleSeed;
import java.time.Instant;
import java.util.List;

public record CafeNpcBusinessSeed(
    List<RoleSeed> roles,
    List<KnowledgeSeed> buildingKnowledge,
    List<RoleKnowledgeSeed> roleKnowledge,
    List<JobAssignmentSeed> jobAssignments) {

  public CafeNpcBusinessSeed {
    roles = List.copyOf(roles);
    buildingKnowledge = List.copyOf(buildingKnowledge);
    roleKnowledge = List.copyOf(roleKnowledge);
    jobAssignments = List.copyOf(jobAssignments);
  }

  public record KnowledgeSeed(
      String topic,
      String category,
      String content,
      String language,
      String tags,
      int priority,
      String sourceType,
      String sourceUrl,
      String sourceMarket,
      DataVerificationStatus verificationStatus,
      Instant verifiedAt,
      Instant effectiveFrom,
      Instant effectiveUntil) {}

  public record RoleKnowledgeSeed(String roleCode, KnowledgeSeed knowledge) {}

  public record JobAssignmentSeed(String npcCode, String roleCode, String sceneCode) {}
}
