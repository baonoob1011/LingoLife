package com.lingolife.backend.vocabulary;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;
import javax.sql.DataSource;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.DatabasePopulatorUtils;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "app.vocabulary.seed-enabled=false")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(
    named = "TEST_DATABASE_URL",
    matches = "^jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/postgres$")
class VocabularySeedPostgresIntegrationTest {
  @DynamicPropertySource
  static void configureDatabase(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", () -> System.getenv("TEST_DATABASE_URL"));
    registry.add(
        "spring.datasource.username",
        () -> System.getenv().getOrDefault("TEST_DATABASE_USERNAME", "postgres"));
    registry.add(
        "spring.datasource.password",
        () -> System.getenv().getOrDefault("TEST_DATABASE_PASSWORD", ""));
  }

  @MockitoBean private CognitoIdentityProviderClient cognitoClient;

  @MockitoBean private JwtDecoder jwtDecoder;

  @Autowired private DataSource dataSource;

  @Test
  void seedCanRunTwiceWithoutAddingDuplicateRows() {
    var jdbc = new JdbcTemplate(dataSource);
    runSeed();
    List<Long> firstRun = snapshot(jdbc);
    runSeed();
    List<Long> secondRun = snapshot(jdbc);

    assertEquals(firstRun, secondRun);
    assertTrue(
        jdbc.queryForObject("select count(*) from stores where code = 'JUNIPER_COFFEE'", Long.class)
            >= 1);
    assertTrue(
        jdbc.queryForObject("select count(*) from products where code like 'CAFE_%'", Long.class)
            >= 9);
    assertTrue(jdbc.queryForObject("select count(*) from object_vocabularies", Long.class) >= 22);
    assertTrue(jdbc.queryForObject("select count(*) from product_vocabularies", Long.class) >= 24);
    assertEquals(
        9L,
        jdbc.queryForObject(
            """
            select count(*) from shop_catalog_items item
            join shop_catalogs catalog on catalog.id = item.catalog_id
            join stores store on store.id = catalog.store_id
            join products product on product.id = item.product_id
            where store.code = 'JUNIPER_COFFEE' and catalog.code = 'JUNIPER_MENU'
              and item.store_id = store.id
              and product.code in ('CAFE_ESPRESSO', 'CAFE_LATTE', 'CAFE_CAPPUCCINO',
                'CAFE_AMERICANO', 'CAFE_MOCHA', 'CAFE_MATCHA_LATTE', 'CAFE_BLACK_TEA',
                'CAFE_CROISSANT', 'CAFE_CHOCOLATE_MUFFIN')
            """,
            Long.class));
    assertEquals(
        21L,
        jdbc.queryForObject(
            """
            select count(*) from catalog_item_variants offer
            join shop_catalog_items item on item.id = offer.catalog_item_id
            join shop_catalogs catalog on catalog.id = item.catalog_id
            join stores store on store.id = catalog.store_id
            join products product on product.id = item.product_id
            join product_variants variant on variant.id = offer.variant_id
            where store.code = 'JUNIPER_COFFEE' and catalog.code = 'JUNIPER_MENU'
              and offer.product_id = item.product_id
              and variant.product_id = item.product_id
              and variant.sku in (product.code || '-SMALL', product.code || '-MEDIUM',
                product.code || '-LARGE')
            """,
            Long.class));
  }

  @Test
  void seedPreservesOperatorEditedCatalogPrice() {
    var jdbc = new JdbcTemplate(dataSource);
    runSeed();
    Long itemId =
        jdbc.queryForObject(
            """
            select item.id from shop_catalog_items item
            join shop_catalogs catalog on catalog.id = item.catalog_id
            join stores store on store.id = catalog.store_id
            join products product on product.id = item.product_id
            where store.code = 'JUNIPER_COFFEE' and catalog.code = 'JUNIPER_MENU'
              and product.code = 'CAFE_ESPRESSO'
            """,
            Long.class);
    BigDecimal originalPrice =
        jdbc.queryForObject(
            "select unit_price from shop_catalog_items where id = ?", BigDecimal.class, itemId);
    BigDecimal editedPrice = originalPrice.add(new BigDecimal("1.00"));
    try {
      jdbc.update("update shop_catalog_items set unit_price = ? where id = ?", editedPrice, itemId);
      runSeed();
      assertEquals(
          0,
          editedPrice.compareTo(
              jdbc.queryForObject(
                  "select unit_price from shop_catalog_items where id = ?",
                  BigDecimal.class,
                  itemId)));
    } finally {
      jdbc.update(
          "update shop_catalog_items set unit_price = ? where id = ?", originalPrice, itemId);
    }
  }

  private void runSeed() {
    var populator =
        new ResourceDatabasePopulator(
            new ClassPathResource("db/vocabulary-schema-extras.sql"),
            new ClassPathResource("db/seed/juniper-vocabulary-v2.sql"));
    populator.setSeparator("@@");
    DatabasePopulatorUtils.execute(populator, dataSource);
  }

  private List<Long> snapshot(JdbcTemplate jdbc) {
    return List.of(
        count(jdbc, "stores"),
        count(jdbc, "shop_catalogs"),
        count(jdbc, "products"),
        count(jdbc, "product_variants"),
        count(jdbc, "product_modifier_groups"),
        count(jdbc, "product_modifiers"),
        count(jdbc, "vocabulary_terms"),
        count(jdbc, "vocabulary_senses"),
        count(jdbc, "vocabulary_translations"),
        count(jdbc, "vocabulary_examples"),
        count(jdbc, "vocabulary_example_translations"),
        count(jdbc, "vocabulary_topic_terms"),
        count(jdbc, "object_vocabularies"),
        count(jdbc, "product_vocabularies"));
  }

  private Long count(JdbcTemplate jdbc, String tableName) {
    return jdbc.queryForObject("select count(*) from " + tableName, Long.class);
  }
}
