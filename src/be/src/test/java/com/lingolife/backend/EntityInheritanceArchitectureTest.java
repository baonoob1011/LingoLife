package com.lingolife.backend;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.player.entity.PlayerSettings;
import com.lingolife.backend.profile.entity.PlayerProfile;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.enums.UserStatus;
import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;
import org.hibernate.annotations.Check;
import org.hibernate.annotations.Checks;
import org.junit.jupiter.api.Test;

class EntityInheritanceArchitectureTest {
  @Test
  void protectedStateHasNoPublicLombokSetter() {
    assertThrows(
        NoSuchMethodException.class, () -> User.class.getMethod("setCognitoSub", String.class));
    assertThrows(
        NoSuchMethodException.class, () -> User.class.getMethod("setStatus", UserStatus.class));
    assertThrows(
        NoSuchMethodException.class, () -> PlayerProfile.class.getMethod("setUser", User.class));
    assertThrows(
        NoSuchMethodException.class,
        () -> PlayerSettings.class.getMethod("setPlayer", PlayerProfile.class));
  }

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
        .should()
        .beAssignableTo(BaseEntity.class)
        .allowEmptyShould(true)
        .check(
            new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages("com.lingolife.backend"));
  }

  @Test
  void entitiesDoNotDeclareTheirOwnPrimaryKeys() {
    var entities =
        new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("com.lingolife.backend");
    for (JavaClass entity : entities) {
      if (!entity.isAnnotatedWith(Entity.class)) {
        continue;
      }
      assertFalse(entity.isAnnotatedWith(IdClass.class), entity.getName());
      for (var field : entity.getFields()) {
        assertFalse(field.isAnnotatedWith(Id.class), field.getFullName());
        assertFalse(field.isAnnotatedWith(EmbeddedId.class), field.getFullName());
      }
    }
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
