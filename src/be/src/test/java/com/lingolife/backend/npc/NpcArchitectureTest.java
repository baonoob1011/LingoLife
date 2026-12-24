package com.lingolife.backend.npc;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.common.entity.BaseUuidEntity;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Entity;
import org.junit.jupiter.api.Test;

class NpcArchitectureTest {
  @Test
  void npcConversationAndLearningModulesStayDecoupledAndExtendBaseEntity() {
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(
                "com.lingolife.backend.npc",
                "com.lingolife.backend.conversation",
                "com.lingolife.backend.learning");

    slices().matching("com.lingolife.backend.(*)..").should().beFreeOfCycles().check(classes);

    noClasses()
        .that()
        .resideInAPackage("com.lingolife.backend.conversation..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("com.lingolife.backend.npc..", "com.lingolife.backend.learning..")
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("com.lingolife.backend.npc..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "com.lingolife.backend.conversation..", "com.lingolife.backend.learning..")
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("com.lingolife.backend.learning..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("com.lingolife.backend.npc..", "com.lingolife.backend.conversation..")
        .check(classes);

    noClasses()
        .should()
        .dependOnClassesThat()
        .resideInAPackage("com.lingolife.backend.auth..")
        .check(classes);

    classes()
        .that()
        .areAnnotatedWith(Entity.class)
        .should()
        .beAssignableTo(BaseEntity.class)
        .orShould()
        .beAssignableTo(BaseUuidEntity.class)
        .check(classes);
  }
}
