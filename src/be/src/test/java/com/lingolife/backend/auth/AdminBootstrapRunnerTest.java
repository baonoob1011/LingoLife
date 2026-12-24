package com.lingolife.backend.auth;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import com.lingolife.backend.auth.config.AdminBootstrapProperties;
import com.lingolife.backend.auth.config.AdminBootstrapRunner;
import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.service.AdminBootstrapService;
import org.junit.jupiter.api.Test;
import org.springframework.boot.DefaultApplicationArguments;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;

class AdminBootstrapRunnerTest {
  private final AdminBootstrapService service = mock(AdminBootstrapService.class);
  private final ApplicationContextRunner context =
      new ApplicationContextRunner()
          .withUserConfiguration(AdminBootstrapRunner.class)
          .withBean(AdminBootstrapService.class, () -> service);

  @Test
  void disabledByDefault() {
    context.run(
        application -> {
          assertTrue(application.getBeansOfType(AdminBootstrapRunner.class).isEmpty());
          verifyNoInteractions(service);
        });
  }

  @Test
  void enabledRunnerBindsConfigurationAndDelegatesToTransactionalService() {
    context
        .withPropertyValues(
            "auth.bootstrap-admin.enabled=true",
            "auth.bootstrap-admin.email=admin@example.com",
            "auth.bootstrap-admin.username=system_admin",
            "auth.bootstrap-admin.password=Test-password-123",
            "auth.bootstrap-admin.display-name=System Administrator")
        .run(
            application -> {
              assertFalse(
                  application
                      .getBean(AdminBootstrapProperties.class)
                      .toString()
                      .contains("Test-password-123"));
              application
                  .getBean(AdminBootstrapRunner.class)
                  .run(new DefaultApplicationArguments());
              verify(service)
                  .createIfMissing(
                      new RegisterRequest(
                          "admin@example.com",
                          "system_admin",
                          "Test-password-123",
                          "System Administrator",
                          "ADMIN"));
            });
  }
}
