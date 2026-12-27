package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Embeddable;
import jakarta.persistence.Entity;
import jakarta.persistence.MappedSuperclass;
import org.junit.jupiter.api.Test;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

class LayerBoundaryArchitectureTest {
  private final JavaClasses classes =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages("com.lingolife.backend");

  @Test
  void persistenceModelsDoNotDependOnApplicationOrSpringComponents() {
    noClasses()
        .that()
        .areAnnotatedWith(Entity.class)
        .or()
        .areAnnotatedWith(MappedSuperclass.class)
        .or()
        .areAnnotatedWith(Embeddable.class)
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "..service..",
            "..repository..",
            "..controller..",
            "..client..",
            "..gateway..",
            "org.springframework..",
            "software.amazon..",
            "java.net.http..")
        .allowEmptyShould(true)
        .check(classes);
    noClasses()
        .that()
        .areAnnotatedWith(Entity.class)
        .should()
        .beAnnotatedWith(Service.class)
        .orShould()
        .beAnnotatedWith(Transactional.class)
        .check(classes);
  }

  @Test
  void controllersRepositoriesAndMappersRespectLayerBoundaries() {
    noClasses()
        .that()
        .resideInAPackage("..controller..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "..repository..",
            "jakarta.persistence..",
            "org.springframework.jdbc..",
            "org.springframework.data.repository..",
            "..service.impl..")
        .allowEmptyShould(true)
        .check(classes);
    noClasses()
        .that()
        .resideInAPackage("..repository..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage("..controller..")
        .allowEmptyShould(true)
        .check(classes);
    noClasses()
        .that()
        .resideInAPackage("..mapper..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "..repository..",
            "jakarta.persistence..",
            "org.springframework.jdbc..",
            "org.springframework.data.repository..")
        .allowEmptyShould(true)
        .check(classes);
  }

  @Test
  void featureModulesHaveNoCycles() {
    slices().matching("com.lingolife.backend.(*)..").should().beFreeOfCycles().check(classes);
  }
}
