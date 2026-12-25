package com.lingolife.backend.auth;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.dependencies.SlicesRuleDefinition.slices;

import com.lingolife.backend.common.controller.BaseController;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import org.junit.jupiter.api.Test;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.RestController;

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

  @Test
  void repositoriesAreJpaInterfacesAndServicesUseExplicitContracts() {
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend.auth");
    classes()
        .that()
        .resideInAPackage("..auth..repository")
        .should()
        .beInterfaces()
        .andShould()
        .beAssignableTo(JpaRepository.class)
        .allowEmptyShould(true)
        .check(classes);
    classes()
        .that()
        .resideInAPackage("..auth..service")
        .and()
        .areTopLevelClasses()
        .should()
        .beInterfaces()
        .check(classes);
    noClasses()
        .that()
        .resideInAnyPackage("..auth..controller..", "..auth..config..")
        .should()
        .dependOnClassesThat()
        .resideInAPackage("..auth..service.impl..")
        .check(classes);
    classes()
        .that()
        .areAnnotatedWith(Service.class)
        .should()
        .resideInAPackage("..auth..service.impl")
        .check(classes);
  }

  @Test
  void controllersUseHttpBaseClassAndDoNotBypassServices() {
    var classes =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend.auth");

    classes()
        .that()
        .areAnnotatedWith(RestController.class)
        .and()
        .resideInAPackage("..auth..controller..")
        .should()
        .beAssignableTo(BaseController.class)
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("..auth..controller..")
        .should()
        .dependOnClassesThat()
        .resideInAnyPackage(
            "..auth..repository..",
            "..auth..entity..",
            "..auth..service.impl..",
            "jakarta.persistence..",
            "javax.persistence..",
            "org.springframework.data.repository..",
            "org.springframework.jdbc..")
        .check(classes);

    noClasses()
        .that()
        .resideInAPackage("..auth..controller..")
        .should()
        .beAnnotatedWith(Transactional.class)
        .check(classes);
  }
}
