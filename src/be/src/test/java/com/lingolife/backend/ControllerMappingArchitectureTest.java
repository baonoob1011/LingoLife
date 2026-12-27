package com.lingolife.backend;

import static org.assertj.core.api.Assertions.assertThat;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.domain.JavaMethod;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

class ControllerMappingArchitectureTest {

  private final JavaClasses classes =
      new ClassFileImporter()
          .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
          .importPackages("com.lingolife.backend");

  @Test
  void controllersMustNotRepeatApiPrefixHandledByContextPath() {
    List<String> violations = new ArrayList<>();

    for (JavaClass clazz : classes) {
      if (!clazz.isAnnotatedWith(RestController.class)) {
        continue;
      }
      if (clazz.isAnnotatedWith(RequestMapping.class)) {
        for (String path : extractPaths(clazz.getAnnotationOfType(RequestMapping.class))) {
          if (hasApiPrefix(path)) {
            violations.add(
                clazz.getName() + " class @RequestMapping must not include '/api' prefix: " + path);
          }
        }
      }
      for (JavaMethod method : clazz.getMethods()) {
        for (String path : extractMethodPaths(method)) {
          if (hasApiPrefix(path)) {
            violations.add(
                clazz.getName()
                    + "#"
                    + method.getName()
                    + " mapping must not include '/api' prefix: "
                    + path);
          }
        }
      }
    }

    assertThat(violations)
        .as(
            "All controller mappings rely on server.servlet.context-path=/api and must not repeat"
                + " '/api'")
        .isEmpty();
  }

  @Test
  void controllersMustLiftCommonMethodPathPrefixToClassRequestMapping() {
    List<String> violations = new ArrayList<>();

    for (JavaClass clazz : classes) {
      if (!clazz.isAnnotatedWith(RestController.class)) {
        continue;
      }

      List<List<String>> methodSegmentLists = new ArrayList<>();
      int handlerCount = 0;

      for (JavaMethod method : clazz.getMethods()) {
        if (!isHttpHandler(method)) {
          continue;
        }
        handlerCount++;
        List<String> paths = extractMethodPaths(method);
        if (paths.isEmpty()) {
          methodSegmentLists.add(List.of());
        } else {
          for (String path : paths) {
            methodSegmentLists.add(splitSegments(path));
          }
        }
      }

      if (handlerCount < 2 || methodSegmentLists.size() < 2) {
        continue;
      }

      List<String> commonPrefix = longestCommonPrefix(methodSegmentLists);
      if (!commonPrefix.isEmpty()) {
        violations.add(
            clazz.getName()
                + " repeats shared prefix '/"
                + String.join("/", commonPrefix)
                + "' across all handler methods; lift it to class-level @RequestMapping");
      }
    }

    assertThat(violations)
        .as("Shared leading path segments across controller methods must be on @RequestMapping")
        .isEmpty();
  }

  private static boolean hasApiPrefix(String rawPath) {
    String normalized = rawPath == null ? "" : rawPath.trim();
    return normalized.equals("/api")
        || normalized.startsWith("/api/")
        || normalized.equals("api")
        || normalized.startsWith("api/");
  }

  private static boolean isHttpHandler(JavaMethod method) {
    return method.isAnnotatedWith(GetMapping.class)
        || method.isAnnotatedWith(PostMapping.class)
        || method.isAnnotatedWith(PutMapping.class)
        || method.isAnnotatedWith(PatchMapping.class)
        || method.isAnnotatedWith(DeleteMapping.class)
        || method.isAnnotatedWith(RequestMapping.class);
  }

  private static List<String> extractPaths(RequestMapping mapping) {
    return mergePaths(mapping.value(), mapping.path());
  }

  private static List<String> extractMethodPaths(JavaMethod method) {
    List<String> paths = new ArrayList<>();
    if (method.isAnnotatedWith(GetMapping.class)) {
      GetMapping ann = method.getAnnotationOfType(GetMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    if (method.isAnnotatedWith(PostMapping.class)) {
      PostMapping ann = method.getAnnotationOfType(PostMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    if (method.isAnnotatedWith(PutMapping.class)) {
      PutMapping ann = method.getAnnotationOfType(PutMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    if (method.isAnnotatedWith(PatchMapping.class)) {
      PatchMapping ann = method.getAnnotationOfType(PatchMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    if (method.isAnnotatedWith(DeleteMapping.class)) {
      DeleteMapping ann = method.getAnnotationOfType(DeleteMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    if (method.isAnnotatedWith(RequestMapping.class)) {
      RequestMapping ann = method.getAnnotationOfType(RequestMapping.class);
      paths.addAll(mergePaths(ann.value(), ann.path()));
    }
    return paths;
  }

  private static List<String> mergePaths(String[] value, String[] path) {
    List<String> result = new ArrayList<>();
    if (value != null) {
      result.addAll(Arrays.asList(value));
    }
    if (path != null) {
      result.addAll(Arrays.asList(path));
    }
    return result;
  }

  private static List<String> splitSegments(String path) {
    if (path == null || path.isBlank()) {
      return List.of();
    }
    List<String> segments = new ArrayList<>();
    for (String part : path.split("/")) {
      if (!part.isBlank()) {
        segments.add(part.trim());
      }
    }
    return segments;
  }

  private static List<String> longestCommonPrefix(List<List<String>> lists) {
    List<String> prefix = new ArrayList<>(lists.getFirst());
    for (int i = 1; i < lists.size() && !prefix.isEmpty(); i++) {
      List<String> current = lists.get(i);
      int limit = Math.min(prefix.size(), current.size());
      int match = 0;
      while (match < limit && prefix.get(match).equals(current.get(match))) {
        match++;
      }
      prefix = new ArrayList<>(prefix.subList(0, match));
    }
    return prefix;
  }
}
