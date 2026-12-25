package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertEquals;

import com.lingolife.backend.common.entity.BaseEntity;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.Checks;
import org.junit.jupiter.api.Test;

class EntityInheritanceArchitectureTest {
  @Test
  void declaredIdentifiersUseLong() {
    var entities =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend");
    for (JavaClass entity : entities) {
      if (!entity.isAnnotatedWith(Entity.class)) continue;
      for (var field : entity.getAllFields()) {
        if (field.isAnnotatedWith(Id.class)) {
          assertEquals(Long.class.getName(), field.getRawType().getName(), field.getFullName());
        }
      }
    }
  }

  @Test
  void allJpaEntitiesInheritTheCommonRoot() {
    classes()
        .that()
        .areAnnotatedWith(Entity.class)
        .and()
        .areNotAnnotatedWith(IdClass.class)
        .should()
        .beAssignableTo(BaseEntity.class)
        .allowEmptyShould(true)
        .check(
            new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.lingolife.backend"));
  }

  @Test
  void jpaEntitiesDoNotDeclareHibernateCheckAnnotations() {
    noClasses()
        .that()
        .areAnnotatedWith(Entity.class)
        .should()
        .beAnnotatedWith(Check.class)
        .orShould()
        .beAnnotatedWith(Checks.class)
        .allowEmptyShould(true)
        .check(
            new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.lingolife.backend"));
  }

  @Test
  void jpaEntitiesDoNotDeclareTableIndexes() {
    var entities =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend");
    for (JavaClass entity : entities) {
      if (!entity.isAnnotatedWith(Entity.class) || !entity.isAnnotatedWith(Table.class)) {
        continue;
      }
      Table table = entity.getAnnotationOfType(Table.class);
      assertEquals(0, table.indexes().length, entity.getFullName() + " must not declare @Index");
    }
  }
}
