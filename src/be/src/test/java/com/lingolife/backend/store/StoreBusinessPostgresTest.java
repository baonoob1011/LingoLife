package com.lingolife.backend.store;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.when;

import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.multiplayer.service.WorldPresenceService;
import com.lingolife.backend.store.dto.request.AssignWorkRequest;
import com.lingolife.backend.store.dto.request.BookingRequest;
import com.lingolife.backend.store.dto.request.CreateStoreOrderRequest;
import com.lingolife.backend.store.dto.request.PaymentRequest;
import com.lingolife.backend.store.dto.request.RestockRequest;
import com.lingolife.backend.store.dto.request.StoreOrderLineRequest;
import com.lingolife.backend.store.entity.GameWallet;
import com.lingolife.backend.store.enums.NpcWorkStatus;
import com.lingolife.backend.store.enums.StorePaymentMethod;
import com.lingolife.backend.store.repository.GameWalletRepository;
import com.lingolife.backend.store.service.StoreBusinessService;
import com.lingolife.backend.user.entity.User;
import com.lingolife.backend.user.repository.UserRepository;
import com.lingolife.backend.user.service.CurrentUserService;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestInstance;
import org.junit.jupiter.api.condition.EnabledIfSystemProperty;
import org.junit.jupiter.api.parallel.Execution;
import org.junit.jupiter.api.parallel.ExecutionMode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.core.io.ClassPathResource;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;

/** Requires an explicitly named disposable loopback database. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@EnabledIfSystemProperty(
    named = "lingolife.store.pg.url",
    matches = "jdbc:postgresql://127\\.0\\.0\\.1:[0-9]+/lingolife_store_test")
@TestPropertySource(
    properties = {
      "spring.jpa.hibernate.ddl-auto=${lingolife.store.ddl:update}",
      "spring.sql.init.mode=always",
      "app.bootstrap.enabled=true",
      "app.bootstrap.admin.enabled=false"
    })
@Execution(ExecutionMode.SAME_THREAD)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class StoreBusinessPostgresTest {
  @DynamicPropertySource
  static void database(DynamicPropertyRegistry registry) {
    registry.add("spring.datasource.url", () -> System.getProperty("lingolife.store.pg.url"));
    registry.add("spring.datasource.username", () -> "postgres");
    registry.add("spring.datasource.password", () -> "");
  }

  @MockitoBean private CognitoIdentityProviderClient cognito;
  @MockitoBean private JwtDecoder decoder;
  @MockitoBean private CurrentUserService currentUser;
  @MockitoBean private WorldPresenceService presence;
  @Autowired private StoreBusinessService service;
  @Autowired private UserRepository users;
  @Autowired private GameWalletRepository wallets;
  @Autowired private JdbcTemplate jdbc;
  @Autowired private PlatformTransactionManager transactions;

  private final ThreadLocal<User> actor = new ThreadLocal<>();
  private long worldId;
  private long cafe;
  private long market;
  private long cinema;
  private long latte;
  private long water;
  private long large;
  private long resource;

  @BeforeAll
  void seed() throws IOException {
    String seed =
        new ClassPathResource("db/seed/store-demo-v6_2.sql")
            .getContentAsString(StandardCharsets.UTF_8);
    new TransactionTemplate(transactions)
        .executeWithoutResult(
            status -> {
              jdbc.execute("SET LOCAL lifelingo.allow_store_demo_seed = 'on'");
              jdbc.execute(seed);
              long count = count("select count(*) from stores where code like 'DEMO_%'");
              long items = count("select count(*) from shop_catalog_items");
              long quantity = count("select coalesce(sum(quantity),0) from store_inventory");
              jdbc.execute(seed);
              assertEquals(count, count("select count(*) from stores where code like 'DEMO_%'"));
              assertEquals(items, count("select count(*) from shop_catalog_items"));
              assertEquals(
                  quantity, count("select coalesce(sum(quantity),0) from store_inventory"));
            });
    worldId = id("select b.world_id from buildings b where b.code = 'cafe'");
    cafe = id("select id from stores where code = 'DEMO_COFFEE'");
    market = id("select id from stores where code = 'DEMO_MARKET'");
    cinema = id("select id from stores where code = 'DEMO_CINEMA'");
    latte =
        id(
            "select i.id from shop_catalog_items i join products p on p.id=i.product_id where p.code='DEMO_LATTE'");
    water =
        id(
            "select i.id from shop_catalog_items i join products p on p.id=i.product_id where p.code='DEMO_WATER'");
    large =
        id(
            "select m.id from product_modifiers m join product_modifier_groups g on g.id=m.group_id where g.catalog_item_id="
                + latte
                + " and m.code='L'");
    resource =
        id(
            "select r.id from service_resources r join store_services s on s.id=r.store_service_id where s.store_id="
                + cinema
                + " and r.code='A01'");
  }

  @BeforeEach
  void setup() {
    actor.set(newPlayer());
    long serviceId =
        id(
            "select id from store_services where store_id="
                + cinema
                + " and code='DEMO_SEAT_BOOKING'");
    resource =
        jdbc.queryForObject(
            "insert into service_resources (store_service_id,code,name,is_active,created_at,updated_at,version) "
                + "values (?,?,?,true,now(),now(),0) returning id",
            Long.class,
            serviceId,
            key(),
            "Test seat");
    when(currentUser.requireCurrentUser()).thenAnswer(call -> actor.get());
    when(currentUser.requireCurrentUserId()).thenAnswer(call -> actor.get().getId());
    when(presence.findWorldIdForUser(anyLong())).thenReturn(Optional.of(worldId));
  }

  @AfterEach
  void cleanupThread() {
    actor.remove();
  }

  @Test
  void catalogPricingOptionsAndCrossStoreValidation() {
    assertEquals(1, service.catalogs(cafe).size());
    long catalog = id("select id from shop_catalogs where store_id=" + cafe);
    assertTrue(service.catalogItems(cafe, catalog, 0, 10).totalElements() > 0);
    assertTrue(service.availability(cafe, latte, null).available());
    var line = new StoreOrderLineRequest(latte, null, List.of(large), 2);
    assertEquals(new BigDecimal("106000.00"), service.quote(cafe, List.of(line)).total());
    assertThrows(AppException.class, () -> service.quote(market, List.of(line)));
    assertThrows(
        AppException.class,
        () -> service.quote(cafe, List.of(new StoreOrderLineRequest(latte, null, List.of(), 1))));
    assertThrows(
        AppException.class,
        () ->
            service.quote(
                market, List.of(new StoreOrderLineRequest(water, null, List.of(large), 1))));
    when(presence.findWorldIdForUser(anyLong())).thenReturn(Optional.of(worldId + 1));
    assertThrows(AppException.class, () -> service.catalogs(cafe));
  }

  @Test
  void orderPaymentRetryOwnershipAndRefund() {
    var request =
        new CreateStoreOrderRequest(
            key(), true, List.of(new StoreOrderLineRequest(latte, null, List.of(large), 1)));
    var order = service.createOrder(cafe, request);
    assertEquals(order.id(), service.createOrder(cafe, request).id());
    assertThrows(
        AppException.class,
        () ->
            service.createOrder(
                cafe,
                new CreateStoreOrderRequest(
                    request.requestKey(),
                    true,
                    List.of(new StoreOrderLineRequest(latte, null, List.of(large), 2)))));
    var paymentRequest = new PaymentRequest(key(), true);
    var payment = service.pay(order.id(), paymentRequest);
    assertEquals(payment.id(), service.pay(order.id(), paymentRequest).id());
    assertThrows(
        AppException.class, () -> service.pay(order.id(), new PaymentRequest(key(), true)));
    User owner = actor.get();
    actor.set(newPlayer());
    assertThrows(AppException.class, () -> service.getOrder(order.id()));
    assertThrows(AppException.class, () -> service.cancel(order.id()));
    actor.set(owner);
    var cancelled = service.cancel(order.id());
    assertEquals("CANCELLED", cancelled.status().name());
    assertEquals(cancelled.status(), service.cancel(order.id()).status());
    assertThrows(AppException.class, () -> service.collect(order.id()));
    assertEquals(
        new BigDecimal("1000000.00"),
        jdbc.queryForObject(
            "select balance from game_wallets where player_id=? and currency='VND'",
            BigDecimal.class,
            owner.getId()));
  }

  @Test
  void competingPaymentsCannotOversell() throws Exception {
    User first = actor.get();
    User second = newPlayer();
    jdbc.update(
        "update store_inventory set quantity=1 where catalog_item_id=? and item_variant_id is null",
        water);
    var line = new StoreOrderLineRequest(water, null, List.of(), 1);
    var a = service.createOrder(market, new CreateStoreOrderRequest(key(), true, List.of(line)));
    actor.set(second);
    var b = service.createOrder(market, new CreateStoreOrderRequest(key(), true, List.of(line)));
    var barrier = new CyclicBarrier(2);
    try (var pool = Executors.newFixedThreadPool(2)) {
      Callable<Boolean> payA = payment(first, a.id(), barrier);
      Callable<Boolean> payB = payment(second, b.id(), barrier);
      var results = pool.invokeAll(List.of(payA, payB));
      int paid = 0;
      for (var result : results) {
        if (result.get()) {
          paid++;
        }
      }
      assertEquals(1, paid);
    }
    assertEquals(
        0L,
        jdbc.queryForObject(
            "select quantity from store_inventory where catalog_item_id=? and item_variant_id is null",
            Long.class,
            water));
  }

  @Test
  void bookingOverlapAndDatabaseConstraints() {
    Instant start = Instant.now().plus(1, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
    var request = new BookingRequest(key(), resource, start, start.plusSeconds(3600));
    var booking = service.book(cinema, request);
    assertEquals(booking.id(), service.book(cinema, request).id());
    assertThrows(
        AppException.class,
        () ->
            service.book(
                cinema,
                new BookingRequest(
                    key(), resource, start.plusSeconds(10), start.plusSeconds(100))));
    assertThrows(
        AppException.class,
        () ->
            service.book(cafe, new BookingRequest(key(), resource, start, start.plusSeconds(10))));
    assertTrue(
        service
                .book(
                    cinema,
                    new BookingRequest(
                        key(), resource, start.plusSeconds(3600), start.plusSeconds(7200)))
                .id()
            > 0);
    var transaction = new TransactionTemplate(transactions);
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                status ->
                    jdbc.update(
                        "update store_inventory set quantity=-1 where catalog_item_id=?", water)));
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                status ->
                    jdbc.update(
                        "update shop_catalog_items set store_id=? where id=?", market, latte)));
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                status ->
                    jdbc.update(
                        "insert into service_bookings (resource_id,player_id,request_key,start_at,end_at,status,created_at,updated_at,version) "
                            + "values (?,?,?,?::timestamptz,?::timestamptz,'CONFIRMED',now(),now(),0)",
                        resource,
                        actor.get().getId(),
                        key(),
                        start.plusSeconds(1).toString(),
                        start.plusSeconds(60).toString())));
    service.cancelBooking(booking.id());
    assertTrue(
        service
                .book(cinema, new BookingRequest(key(), resource, start, start.plusSeconds(3600)))
                .id()
            > 0);
  }

  @Test
  void competingBookingsCannotOverlap() throws Exception {
    User first = actor.get();
    User second = newPlayer();
    Instant start = Instant.now().plus(3, ChronoUnit.DAYS).truncatedTo(ChronoUnit.SECONDS);
    var barrier = new CyclicBarrier(2);
    try (var pool = Executors.newFixedThreadPool(2)) {
      var results =
          pool.invokeAll(List.of(booking(first, start, barrier), booking(second, start, barrier)));
      int confirmed = 0;
      for (var result : results) {
        if (result.get()) {
          confirmed++;
        }
      }
      assertEquals(1, confirmed);
    }
  }

  @Test
  void variantPricesAndForeignKeysAreScopedToProduct() {
    long catalog = id("select id from shop_catalogs where store_id=" + cafe);
    long product =
        jdbc.queryForObject(
            "insert into products (code,name,status,created_at,updated_at,version) values (?,?,'ACTIVE',now(),now(),0) returning id",
            Long.class,
            key(),
            "Test product");
    long item =
        jdbc.queryForObject(
            "insert into shop_catalog_items (catalog_id,store_id,product_id,unit_price,is_available,display_order,stock_tracked,created_at,updated_at,version) "
                + "values (?,?,?,100,true,0,false,now(),now(),0) returning id",
            Long.class,
            catalog,
            cafe,
            product);
    long variant =
        jdbc.queryForObject(
            "insert into product_variants (product_id,sku,name,is_active,created_at,updated_at,version) values (?,?,?,true,now(),now(),0) returning id",
            Long.class,
            product,
            key(),
            "Variant");
    long offer =
        jdbc.queryForObject(
            "insert into catalog_item_variants (catalog_item_id,product_id,variant_id,unit_price,is_available,created_at,updated_at,version) "
                + "values (?,?,?,125,true,now(),now(),0) returning id",
            Long.class,
            item,
            product,
            variant);
    assertEquals(
        new BigDecimal("125.00"),
        service.quote(cafe, List.of(new StoreOrderLineRequest(item, offer, List.of(), 1))).total());
    assertThrows(
        AppException.class,
        () -> service.quote(cafe, List.of(new StoreOrderLineRequest(item, null, List.of(), 1))));
    var transaction = new TransactionTemplate(transactions);
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                status ->
                    jdbc.update(
                        "update catalog_item_variants set product_id=? where id=?", -1, offer)));
  }

  @Test
  void categoryCyclesAreRejectedByPostgres() {
    long parent =
        jdbc.queryForObject(
            "insert into product_categories (code,name,created_at,updated_at,version) values (?,?,now(),now(),0) returning id",
            Long.class,
            key(),
            "Parent");
    long child =
        jdbc.queryForObject(
            "insert into product_categories (code,name,parent_id,created_at,updated_at,version) values (?,?,?,now(),now(),0) returning id",
            Long.class,
            key(),
            "Child",
            parent);
    var transaction = new TransactionTemplate(transactions);
    assertThrows(
        DataIntegrityViolationException.class,
        () ->
            transaction.executeWithoutResult(
                status ->
                    jdbc.update(
                        "update product_categories set parent_id=? where id=?", child, parent)));
  }

  @Test
  @WithMockUser(authorities = "ADMIN_STORE_MANAGE")
  void restockIsIdempotentAndRecorded() {
    long stock =
        id(
            "select id from store_inventory where catalog_item_id="
                + water
                + " and item_variant_id is null");
    long before = id("select quantity from store_inventory where id=" + stock);
    var request = new RestockRequest(key(), 5);
    var movement = service.restock(stock, request);
    assertEquals(movement.movementId(), service.restock(stock, request).movementId());
    assertThrows(
        AppException.class,
        () -> service.restock(stock, new RestockRequest(request.requestKey(), 6)));
    assertEquals(before + 5, id("select quantity from store_inventory where id=" + stock));
    assertEquals(
        1,
        count(
            "select count(*) from inventory_movements where request_key='"
                + request.requestKey()
                + "'"));
  }

  @Test
  @WithMockUser(authorities = "STORE_ORDER")
  void restockRequiresAdminPermission() {
    assertThrows(
        AccessDeniedException.class, () -> service.restock(1L, new RestockRequest(key(), 1)));
  }

  private Callable<Boolean> booking(User user, Instant start, CyclicBarrier barrier) {
    return () -> {
      actor.set(user);
      try {
        barrier.await();
        service.book(cinema, new BookingRequest(key(), resource, start, start.plusSeconds(3600)));
        return true;
      } catch (AppException expected) {
        return false;
      } finally {
        actor.remove();
      }
    };
  }

  @Test
  @WithMockUser(authorities = "ADMIN_STORE_MANAGE")
  void npcWorkRequiresMatchingSceneAndValidTransitions() {
    var request =
        new CreateStoreOrderRequest(
            key(), true, List.of(new StoreOrderLineRequest(latte, null, List.of(large), 1)));
    var order = service.createOrder(cafe, request);
    service.pay(order.id(), new PaymentRequest(key(), true));
    long npc =
        id(
            "select n.id from npcs n join scenes s on s.id=n.scene_id where s.code='cafe' and n.is_active=true limit 1");
    long role = id("select role_id from npcs where id=" + npc);
    long scene = id("select scene_id from npcs where id=" + npc);
    long assignment =
        jdbc.queryForObject(
            "insert into npc_job_assignments (npc_id,role_id,scene_id,is_active,created_at,updated_at,version) "
                + "values (?,?,?,true,now(),now(),0) returning id",
            Long.class,
            npc,
            role,
            scene);
    long routine =
        jdbc.queryForObject(
            "insert into npc_routines (role_id,routine_code,routine_name,is_active,created_at,updated_at,version) "
                + "values (?,?,?,true,now(),now(),0) returning id",
            Long.class,
            role,
            key(),
            "Test preparation");
    long foreignNpc =
        id(
            "select n.id from npcs n join scenes s on s.id=n.scene_id where s.code='market' and n.is_active=true limit 1");
    long foreignRole = id("select role_id from npcs where id=" + foreignNpc);
    long foreignScene = id("select scene_id from npcs where id=" + foreignNpc);
    long foreignAssignment =
        jdbc.queryForObject(
            "insert into npc_job_assignments (npc_id,role_id,scene_id,is_active,created_at,updated_at,version) "
                + "values (?,?,?,true,now(),now(),0) returning id",
            Long.class,
            foreignNpc,
            foreignRole,
            foreignScene);
    assertThrows(
        AppException.class,
        () -> service.assignWork(order.id(), new AssignWorkRequest(foreignAssignment, routine)));
    assertEquals(
        NpcWorkStatus.ASSIGNED,
        service.assignWork(order.id(), new AssignWorkRequest(assignment, routine)).status());
    assertThrows(AppException.class, () -> service.updateWork(order.id(), NpcWorkStatus.COMPLETED));
    service.updateWork(order.id(), NpcWorkStatus.IN_PROGRESS);
    service.updateWork(order.id(), NpcWorkStatus.COMPLETED);
    assertEquals("COMPLETED", service.collect(order.id()).status().name());
  }

  @Test
  void learningPaymentPersistsPracticeWithoutWalletOrStockMutation() {
    User owner = actor.get();
    jdbc.update(
        "update game_wallets set balance=0 where player_id=? and currency='VND'", owner.getId());
    var order =
        service.createOrder(
            cafe,
            new CreateStoreOrderRequest(
                key(), true, List.of(new StoreOrderLineRequest(latte, null, List.of(large), 1))));
    var paymentRequest = new PaymentRequest(key(), true, StorePaymentMethod.LEARNING_SIMULATION);

    var payment = service.pay(order.id(), paymentRequest);

    assertEquals(StorePaymentMethod.LEARNING_SIMULATION, payment.paymentMethod());
    assertEquals(payment.id(), service.pay(order.id(), paymentRequest).id());
    assertEquals(
        "LEARNING_SIMULATION",
        jdbc.queryForObject(
            "select payment_method from store_payments where order_id=?",
            String.class,
            order.id()));
    assertEquals(
        0,
        jdbc.queryForObject(
                "select balance from game_wallets where player_id=? and currency='VND'",
                BigDecimal.class,
                owner.getId())
            .compareTo(BigDecimal.ZERO));
    assertEquals(
        0,
        count(
            "select count(*) from inventory_movements where order_id="
                + order.id()
                + " and kind='SALE'"));

    service.cancel(order.id());

    assertEquals(
        0,
        jdbc.queryForObject(
                "select balance from game_wallets where player_id=? and currency='VND'",
                BigDecimal.class,
                owner.getId())
            .compareTo(BigDecimal.ZERO));
    assertEquals(
        "REFUNDED",
        jdbc.queryForObject(
            "select status from store_payments where order_id=?", String.class, order.id()));
  }

  private Callable<Boolean> payment(User user, Long order, CyclicBarrier barrier) {
    return () -> {
      actor.set(user);
      try {
        barrier.await();
        service.pay(order, new PaymentRequest(key(), true));
        return true;
      } catch (AppException expected) {
        return false;
      } finally {
        actor.remove();
      }
    };
  }

  private User newPlayer() {
    return new TransactionTemplate(transactions)
        .execute(
            status -> {
              String key = key();
              User user =
                  users.save(User.builder().cognitoSub(key).email(key + "@example.test").build());
              wallets.save(
                  GameWallet.builder()
                      .player(user)
                      .currency("VND")
                      .balance(new BigDecimal("1000000.00"))
                      .build());
              return user;
            });
  }

  private String key() {
    return UUID.randomUUID().toString();
  }

  private long id(String sql) {
    return jdbc.queryForObject(sql, Long.class);
  }

  private long count(String sql) {
    return jdbc.queryForObject(sql, Long.class);
  }
}
