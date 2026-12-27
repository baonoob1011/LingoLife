package com.lingolife.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

class ControllerPermissionArchitectureTest {

  private static final Set<String> PUBLIC_AUTH_CONTROLLERS = Set.of("CognitoAuthController");

  private final JavaClasses classes =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages("com.lingolife.backend");

  @Test
  void everyProtectedControllerEndpointUsesPermissionBasedPreAuthorize() {
    List<String> violations = new ArrayList<>();

    for (JavaClass clazz : classes) {
      if (!clazz.isAnnotatedWith(RestController.class)) {
        continue;
      }
      if (PUBLIC_AUTH_CONTROLLERS.contains(clazz.getSimpleName())) {
        continue;
      }

      boolean classHasPreAuthorize = clazz.isAnnotatedWith(PreAuthorize.class);
      if (classHasPreAuthorize) {
        String expr = clazz.getAnnotationOfType(PreAuthorize.class).value();
        validateExpression(clazz.getName(), expr, violations);
      }

      for (JavaMethod method : clazz.getMethods()) {
        if (!isHttpHandler(method)) {
          continue;
        }
        boolean methodHasPreAuthorize = method.isAnnotatedWith(PreAuthorize.class);
        if (!classHasPreAuthorize && !methodHasPreAuthorize) {
          violations.add(
              clazz.getName()
                  + "#"
                  + method.getName()
                  + " is missing @PreAuthorize(\"hasAuthority(...)\")");
        }
        if (methodHasPreAuthorize) {
          String expr = method.getAnnotationOfType(PreAuthorize.class).value();
          validateExpression(clazz.getName() + "#" + method.getName(), expr, violations);
        }
      }
    }

    assertThat(violations)
        .as(
            "All protected controllers/endpoints must declare permission-based @PreAuthorize(\"hasAuthority(...)\")")
        .isEmpty();
  }

  private static boolean isHttpHandler(JavaMethod method) {
    return method.isAnnotatedWith(GetMapping.class)
        || method.isAnnotatedWith(PostMapping.class)
        || method.isAnnotatedWith(PutMapping.class)
        || method.isAnnotatedWith(PatchMapping.class)
        || method.isAnnotatedWith(DeleteMapping.class)
        || method.isAnnotatedWith(RequestMapping.class);
  }

  private static void validateExpression(
      String target, String expression, List<String> violations) {
    if (expression == null || !expression.contains("hasAuthority(")) {
      violations.add(
          target + " must authorize by permission using hasAuthority(...), found: " + expression);
    }
    if (expression != null && expression.contains("hasRole(")) {
      violations.add(
          target + " must not use hasRole(...); authorize by permission via hasAuthority(...)");
    }
  }
}
