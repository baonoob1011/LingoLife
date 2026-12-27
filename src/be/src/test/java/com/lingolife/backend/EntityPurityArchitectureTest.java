package com.lingolife.backend;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.sun.source.tree.AssignmentTree;
import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.ExpressionStatementTree;
import com.sun.source.tree.ExpressionTree;
import com.sun.source.tree.IdentifierTree;
import com.sun.source.tree.MemberSelectTree;
import com.sun.source.tree.MethodInvocationTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.NewClassTree;
import com.sun.source.tree.ReturnTree;
import com.sun.source.tree.Tree;
import com.sun.source.tree.VariableTree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.TreePathScanner;
import com.sun.source.util.Trees;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.ToolProvider;
import org.junit.jupiter.api.Test;

class EntityPurityArchitectureTest {
  private static final Set<String> PERSISTENCE_TYPES =
      Set.of("Entity", "MappedSuperclass", "Embeddable");

  @Test
  void persistenceModelsContainOnlySimpleAccessorsAndApprovedIdentityMethods() throws IOException {
    JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
    assertTrue(compiler != null, "Architecture checks require a JDK");
    try (var files = compiler.getStandardFileManager(null, null, StandardCharsets.UTF_8);
        var paths = Files.walk(Path.of("src/main/java"))) {
      List<Path> sources = paths.filter(p -> p.toString().endsWith(".java")).toList();
      var task =
          (JavacTask)
              compiler.getTask(
                  null,
                  files,
                  null,
                  List.of("-proc:none"),
                  null,
                  files.getJavaFileObjectsFromPaths(sources));
      List<String> violations = inspect(task);
      assertTrue(violations.isEmpty(), String.join(System.lineSeparator(), violations));
    }
  }

  @Test
  void rejectsBusinessLogicEvenWhenNamedLikeAnAccessor() throws IOException {
    var source =
        new SimpleJavaFileObject(URI.create("string:///Example.java"), JavaFileObject.Kind.SOURCE) {
          @Override
          public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return "@Entity class Example { String name; String getName() { return name.trim(); }"
                + " void setName(String value) { if (value != null) name = value; } }";
          }
        };
    JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
    try (var files = compiler.getStandardFileManager(null, null, StandardCharsets.UTF_8)) {
      var task =
          (JavacTask)
              compiler.getTask(null, files, null, List.of("-proc:none"), null, List.of(source));
      List<String> violations = inspect(task);
      assertFalse(violations.isEmpty());
      assertTrue(violations.stream().anyMatch(v -> v.contains("getName")));
      assertTrue(violations.stream().anyMatch(v -> v.contains("setName")));
    }
  }

  private static List<String> inspect(JavacTask task) throws IOException {
    Trees trees = Trees.instance(task);
    List<String> violations = new ArrayList<>();
    for (CompilationUnitTree unit : task.parse()) {
      new TreePathScanner<Void, Void>() {
        @Override
        public Void visitClass(ClassTree type, Void unused) {
          if (type.getModifiers().getAnnotations().stream()
              .map(a -> simpleName(a.getAnnotationType().toString()))
              .anyMatch(PERSISTENCE_TYPES::contains)) {
            Set<String> fields =
                type.getMembers().stream()
                    .filter(VariableTree.class::isInstance)
                    .map(VariableTree.class::cast)
                    .map(v -> v.getName().toString())
                    .collect(Collectors.toSet());
            for (Tree member : type.getMembers()) {
              if (member instanceof VariableTree variable
                  && variable.getModifiers().getAnnotations().stream()
                      .map(a -> simpleName(a.getAnnotationType().toString()))
                      .anyMatch("Setter"::equals)) {
                long position = trees.getSourcePositions().getStartPosition(unit, variable);
                long line = unit.getLineMap().getLineNumber(position);
                violations.add(
                    unit.getSourceFile().getName()
                        + ":"
                        + line
                        + " "
                        + type.getSimpleName()
                        + "."
                        + variable.getName()
                        + " must not use field-level @Setter; declare @Setter on the class only");
                continue;
              }
              boolean invalid =
                  member instanceof MethodTree method
                      ? !allowedMethod(type, method, fields)
                      : member.getKind() == Tree.Kind.BLOCK;
              if (invalid) {
                long position = trees.getSourcePositions().getStartPosition(unit, member);
                long line = unit.getLineMap().getLineNumber(position);
                String name =
                    member instanceof MethodTree method
                        ? method.getName().toString()
                        : "initializer";
                violations.add(
                    unit.getSourceFile().getName()
                        + ":"
                        + line
                        + " "
                        + type.getSimpleName()
                        + "."
                        + name
                        + " must be a simple persistence accessor; move business behavior to a service");
              }
            }
          }
          return super.visitClass(type, unused);
        }
      }.scan(unit, null);
    }
    return violations;
  }

  private static boolean allowedMethod(ClassTree owner, MethodTree method, Set<String> fields) {
    if (method.getBody() == null) return false;
    if (method.getModifiers().getAnnotations().stream()
        .map(a -> simpleName(a.getAnnotationType().toString()))
        .anyMatch(
            Set.of(
                    "PrePersist",
                    "PostPersist",
                    "PreUpdate",
                    "PostUpdate",
                    "PreRemove",
                    "PostRemove",
                    "PostLoad",
                    "Transactional")
                ::contains)) return false;
    String name = method.getName().toString();
    // The shared base implements Hibernate proxy-safe identity semantics.
    if (owner.getSimpleName().contentEquals("BaseEntity")
        && (name.equals("equals") || name.equals("hashCode"))) return true;
    var statements = method.getBody().getStatements();
    if (name.equals("<init>")) {
      return statements.stream()
          .allMatch(
              s -> {
                if (!(s instanceof ExpressionStatementTree expression)) return false;
                if (expression.getExpression() instanceof MethodInvocationTree call) {
                  return call.getMethodSelect().toString().equals("super")
                      && call.getArguments().isEmpty();
                }
                return expression.getExpression() instanceof AssignmentTree assignment
                    && fields.contains(fieldName(assignment.getVariable()))
                    && method.getParameters().stream()
                        .anyMatch(
                            p -> p.getName().contentEquals(assignment.getExpression().toString()));
              });
    }
    if (statements.size() != 1) return false;
    if (method.getParameters().isEmpty() && statements.getFirst() instanceof ReturnTree result) {
      String field = fieldName(result.getExpression());
      if (field == null
          && result.getExpression() instanceof MethodInvocationTree call
          && call.getMethodSelect().toString().equals("Collections.unmodifiableSet")
          && call.getArguments().size() == 1) {
        field = fieldName(call.getArguments().getFirst());
        if (!Set.of("roles", "permissions").contains(field == null ? "" : field)) return false;
      }
      return field != null
          && fields.contains(field)
          && (name.equals("get" + capitalize(field)) || name.equals("is" + capitalize(field)));
    }
    if (method.getParameters().size() == 1
        && statements.getFirst() instanceof ExpressionStatementTree expression
        && expression.getExpression() instanceof AssignmentTree assignment) {
      String field = fieldName(assignment.getVariable());
      if (field == null || !fields.contains(field) || !name.equals("set" + capitalize(field)))
        return false;
      String parameter = method.getParameters().getFirst().getName().toString();
      ExpressionTree value = assignment.getExpression();
      if (value.toString().equals(parameter)) return true;
      return Set.of("roles", "permissions").contains(field)
          && value instanceof NewClassTree copy
          && copy.getIdentifier().toString().startsWith("HashSet")
          && copy.getArguments().size() == 1
          && copy.getArguments().getFirst().toString().equals(parameter);
    }
    return false;
  }

  private static String fieldName(ExpressionTree expression) {
    if (expression instanceof IdentifierTree identifier) return identifier.getName().toString();
    if (expression instanceof MemberSelectTree select
        && select.getExpression().toString().equals("this")) {
      return select.getIdentifier().toString();
    }
    return null;
  }

  private static String capitalize(String value) {
    return Character.toUpperCase(value.charAt(0)) + value.substring(1);
  }

  private static String simpleName(String value) {
    return value.substring(value.lastIndexOf('.') + 1);
  }
}
