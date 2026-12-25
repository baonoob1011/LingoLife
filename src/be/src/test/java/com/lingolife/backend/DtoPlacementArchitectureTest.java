package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Entity;
import org.junit.jupiter.api.Test;

class DtoPlacementArchitectureTest {
  @Test
  void transportContractsHaveExplicitPackages() {
    var production =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend");
    classes()
        .that()
        .haveSimpleNameEndingWith("Request")
        .should()
        .resideInAPackage("..dto.request..")
        .check(production);
    classes()
        .that()
        .haveSimpleNameEndingWith("Response")
        .should()
        .resideInAPackage("..dto.response..")
        .check(production);
    classes()
        .that()
        .resideInAPackage("..entity..")
        .and()
        .areRecords()
        .should()
        .haveSimpleName("Key")
        .allowEmptyShould(true)
        .check(production);
    noClasses()
        .that()
        .resideInAPackage("..dto..")
        .should()
        .beAnnotatedWith(Entity.class)
        .check(production);
  }
}
