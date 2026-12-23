package com.lingolife.backend.auth;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

class AuthArchitectureTest {
  @Test
  void authPackagesHaveNoCyclesOrDependencyOnTaxiInternals() {
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend.auth");
    slices().matching("com.lingolife.backend.auth.(*)..").should().beFreeOfCycles().check(classes);
    noClasses()
        .should()
        .dependOnClassesThat()
        .resideInAPackage("com.lingolife.backend.ride..")
        .check(classes);
  }
}
