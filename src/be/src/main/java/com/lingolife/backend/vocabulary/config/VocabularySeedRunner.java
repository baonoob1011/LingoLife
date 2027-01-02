package com.lingolife.backend.vocabulary.config;

import javax.sql.DataSource;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.DatabasePopulatorUtils;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Order(8)
@RequiredArgsConstructor
@Profile({"dev", "test", "local"})
@ConditionalOnProperty(name = "app.vocabulary.seed-enabled", havingValue = "true")
public class VocabularySeedRunner implements ApplicationRunner {
  private final DataSource dataSource;

  @Override
  @Transactional
  public void run(ApplicationArguments args) {
    ResourceDatabasePopulator populator =
        new ResourceDatabasePopulator(
            new ClassPathResource("db/vocabulary-schema-extras.sql"),
            new ClassPathResource("db/seed/juniper-vocabulary-v2.sql"),
            new ClassPathResource("db/seed/cafe/structured-catalog.sql"),
            new ClassPathResource("db/seed/city-vocabulary-v1.sql"));
    populator.setSeparator("@@");
    DatabasePopulatorUtils.execute(populator, dataSource);
  }
}
