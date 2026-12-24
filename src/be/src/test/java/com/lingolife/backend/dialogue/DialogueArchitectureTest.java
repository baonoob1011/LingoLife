package com.lingolife.backend.dialogue;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.stereotype.Service;

class DialogueArchitectureTest {
  @Test
  void enforceModularBoundariesAndServiceInterfacePlacement() {
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(
                "com.lingolife.backend.npc",
                "com.lingolife.backend.conversation",
                "com.lingolife.backend.learning",
                "com.lingolife.backend.dialogue");

    slices().matching("com.lingolife.backend.(*)..").should().beFreeOfCycles().check(classes);

    classes()
        .that()
        .areAnnotatedWith(Service.class)
        .should()
        .resideInAPackage("..service.impl..")
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("..controller..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage("..service.impl..", "..repository..", "..entity..")
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("com.lingolife.backend.dialogue..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "com.lingolife.backend.npc.service.impl..",
            "com.lingolife.backend.npc.repository..",
            "com.lingolife.backend.npc.entity..",
            "com.lingolife.backend.conversation.service.impl..",
            "com.lingolife.backend.conversation.repository..",
            "com.lingolife.backend.conversation.entity..",
            "com.lingolife.backend.learning.service.impl..",
            "com.lingolife.backend.learning.repository..",
            "com.lingolife.backend.learning.entity..",
            "com.lingolife.backend.auth..")
        .check(classes);
  }
}
