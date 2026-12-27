package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;

class AdminPackageArchitectureTest {

  private final JavaClasses classes =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages("com.lingolife.backend");

  @Test
  void adminClassesBelongToAdminModule() {
    classes()
        .that()
        .haveSimpleNameStartingWith("Admin")
        .should()
        .resideInAPackage("..backend.admin..")
        .check(classes);
  }

  @Test
  void domainModulesDoNotDependOnAdmin() {
    noClasses()
        .that()
        .resideOutsideOfPackage("..backend.admin..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage("..backend.admin..")
        .check(classes);
  }
}
