package com.lingolife.backend.store.service.impl;

import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import com.lingolife.backend.multiplayer.service.WorldPresenceService;
import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import com.lingolife.backend.npc.repository.NpcJobAssignmentRepository;
import com.lingolife.backend.npc.repository.NpcRoutineRepository;
import com.lingolife.backend.npc.service.NpcCatalogService;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.store.dto.request.AssignWorkRequest;
import com.lingolife.backend.store.dto.request.BookingRequest;
import com.lingolife.backend.store.dto.request.CreateStoreOrderRequest;
import com.lingolife.backend.store.dto.request.PaymentRequest;
import com.lingolife.backend.store.dto.request.RestockRequest;
import com.lingolife.backend.store.dto.request.StoreOrderLineRequest;
import com.lingolife.backend.store.dto.response.AvailabilityResponse;
import com.lingolife.backend.store.dto.response.BookingResponse;
import com.lingolife.backend.store.dto.response.CatalogItemDetails;
import com.lingolife.backend.store.dto.response.CatalogItemResponse;
import com.lingolife.backend.store.dto.response.CatalogResponse;
import com.lingolife.backend.store.dto.response.ModifierGroupDetails;
import com.lingolife.backend.store.dto.response.OrderQuoteResponse;
import com.lingolife.backend.store.dto.response.OrderResponse;
import com.lingolife.backend.store.dto.response.PaymentResponse;
import com.lingolife.backend.store.dto.response.RestockResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogIngredientResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogItemResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogModifierGroupResponse;
import com.lingolife.backend.store.dto.response.StoreCatalogResponse;
import com.lingolife.backend.store.dto.response.StorePageResponse;
import com.lingolife.backend.store.dto.response.WorkResponse;
import com.lingolife.backend.store.entity.CatalogItemVariant;
import com.lingolife.backend.store.entity.GameWallet;
import com.lingolife.backend.store.entity.IngredientTranslation;
import com.lingolife.backend.store.entity.InventoryMovement;
import com.lingolife.backend.store.entity.NpcWorkExecution;
import com.lingolife.backend.store.entity.ProductIngredient;
import com.lingolife.backend.store.entity.ProductModifier;
import com.lingolife.backend.store.entity.ProductModifierGroup;
import com.lingolife.backend.store.entity.ProductTranslation;
import com.lingolife.backend.store.entity.ServiceBooking;
import com.lingolife.backend.store.entity.ShopCatalog;
import com.lingolife.backend.store.entity.ShopCatalogItem;
import com.lingolife.backend.store.entity.Store;
import com.lingolife.backend.store.entity.StoreInventory;
import com.lingolife.backend.store.entity.StoreOrder;
import com.lingolife.backend.store.entity.StoreOrderItem;
import com.lingolife.backend.store.entity.StoreOrderItemOption;
import com.lingolife.backend.store.entity.StorePayment;
import com.lingolife.backend.store.enums.BookingStatus;
import com.lingolife.backend.store.enums.InventoryMovementKind;
import com.lingolife.backend.store.enums.NpcWorkStatus;
import com.lingolife.backend.store.enums.ProductStatus;
import com.lingolife.backend.store.enums.StoreOrderStatus;
import com.lingolife.backend.store.enums.StorePaymentMethod;
import com.lingolife.backend.store.enums.StorePaymentStatus;
import com.lingolife.backend.store.mapper.StoreCatalogMapper;
import com.lingolife.backend.store.mapper.StoreMapper;
import com.lingolife.backend.store.repository.CatalogItemVariantRepository;
import com.lingolife.backend.store.repository.GameWalletRepository;
import com.lingolife.backend.store.repository.IngredientTranslationRepository;
import com.lingolife.backend.store.repository.InventoryMovementRepository;
import com.lingolife.backend.store.repository.NpcWorkExecutionRepository;
import com.lingolife.backend.store.repository.ProductIngredientRepository;
import com.lingolife.backend.store.repository.ProductModifierGroupRepository;
import com.lingolife.backend.store.repository.ProductModifierRepository;
import com.lingolife.backend.store.repository.ProductTranslationRepository;
import com.lingolife.backend.store.repository.ServiceBookingRepository;
import com.lingolife.backend.store.repository.ServiceResourceRepository;
import com.lingolife.backend.store.repository.ShopCatalogItemRepository;
import com.lingolife.backend.store.repository.ShopCatalogRepository;
import com.lingolife.backend.store.repository.StoreInventoryRepository;
import com.lingolife.backend.store.repository.StoreOrderItemOptionRepository;
import com.lingolife.backend.store.repository.StoreOrderItemRepository;
import com.lingolife.backend.store.repository.StoreOrderRepository;
import com.lingolife.backend.store.repository.StorePaymentRepository;
import com.lingolife.backend.store.repository.StoreRepository;
import com.lingolife.backend.store.service.StoreBusinessService;
import com.lingolife.backend.user.service.CurrentUserService;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class StoreBusinessServiceImpl implements StoreBusinessService {
  private static final int MAX_PAGE_SIZE = 100;
  private static final int MAX_LINES = 50;
  private static final int MAX_QUANTITY = 100;
  private static final BigDecimal MAX_AMOUNT = new BigDecimal("9999999999.99");

  private final StoreRepository stores;
  private final ShopCatalogRepository catalogs;
  private final ShopCatalogItemRepository catalogItems;
  private final CatalogItemVariantRepository variants;
  private final ProductModifierGroupRepository groups;
  private final ProductModifierRepository modifiers;
  private final StoreInventoryRepository inventory;
  private final StoreOrderRepository orders;
  private final StoreOrderItemRepository orderItems;
  private final StoreOrderItemOptionRepository orderOptions;
  private final GameWalletRepository wallets;
  private final StorePaymentRepository payments;
  private final InventoryMovementRepository movements;
  private final NpcWorkExecutionRepository work;
  private final NpcJobAssignmentRepository assignments;
  private final NpcRoutineRepository routines;

  private final NpcCatalogService npcCatalogService;
  private final ServiceResourceRepository resources;
  private final ServiceBookingRepository bookings;
  private final CurrentUserService currentUser;
  private final WorldPresenceService worldPresence;
  private final StoreMapper mapper;
  private final StoreCatalogMapper catalogMapper;
  private final ProductTranslationRepository productTranslations;
  private final IngredientTranslationRepository ingredientTranslations;
  private final ProductIngredientRepository productIngredients;

  @Override
  @Transactional(readOnly = true)
  public StoreCatalogResponse catalogByCode(String storeCode, String catalogCode, String locale) {
    if (storeCode == null || storeCode.isBlank() || catalogCode == null || catalogCode.isBlank()) {
      throw invalid("Store and catalog codes are required");
    }
    Store store = stores.findByCodeAndActiveTrue(storeCode).orElseThrow(this::missing);
    requireWorld(store, currentUser.requireCurrentUserId());
    var catalog =
        catalogs.findByStoreIdAndActiveTrueOrderByCodeAsc(store.getId()).stream()
            .filter(item -> item.getCode().equals(catalogCode))
            .findFirst()
            .orElseThrow(this::missing);

    String requestedLocale = normalizeCatalogLocale(locale);
    return loadCatalog(
        store,
        catalog,
        requestedLocale,
        npcCatalogService.findDialogueScriptsByBuilding(
            store.getBuilding().getId(), requestedLocale));
  }

  private StoreCatalogResponse loadCatalog(
      Store store,
      ShopCatalog catalog,
      String requestedLocale,
      List<NpcDialogueScriptResponse> dialogueScripts) {
    var page =
        catalogItems.findCatalogPage(
            catalog.getId(), ProductStatus.ACTIVE, PageRequest.of(0, MAX_PAGE_SIZE));
    List<ShopCatalogItem> items = page.getContent();
    List<Long> itemIds = items.stream().map(ShopCatalogItem::getId).toList();
    List<Long> productIds =
        items.stream().map(item -> item.getProduct().getId()).distinct().toList();
    if (items.isEmpty()) {
      return catalogMapper.catalog(
          store.getId(),
          store.getCode(),
          store.getName(),
          catalog.getCode(),
          requestedLocale,
          catalog.getCurrency(),
          List.of(),
          dialogueScripts);
    }

    Map<Long, ProductTranslation> productText =
        preferredTranslations(
            productTranslations.findByProductIdInAndLocaleIn(
                productIds, List.of(requestedLocale, "en-US")),
            requestedLocale);
    List<CatalogItemVariant> itemVariants = variants.findByCatalogItemIdInAndAvailableTrue(itemIds);
    List<ProductModifierGroup> itemGroups =
        groups.findByCatalogItemIdInOrderByDisplayOrderAsc(itemIds);
    List<Long> groupIds = itemGroups.stream().map(ProductModifierGroup::getId).toList();
    List<ProductModifier> itemModifiers =
        groupIds.isEmpty()
            ? List.of()
            : modifiers.findByGroupIdInAndAvailableTrueOrderByDisplayOrderAsc(groupIds);
    List<ProductIngredient> ingredientRelations =
        productIds.isEmpty()
            ? List.of()
            : productIngredients.findByProductIdInWithIngredient(productIds);
    List<Long> ingredientIds =
        ingredientRelations.stream()
            .map(relation -> relation.getIngredient().getId())
            .distinct()
            .toList();
    Map<Long, IngredientTranslation> ingredientText =
        ingredientIds.isEmpty()
            ? Map.of()
            : preferredIngredientTranslations(
                ingredientTranslations.findByIngredientIdInAndLocaleIn(
                    ingredientIds, List.of(requestedLocale, "en-US")),
                requestedLocale);

    Map<Long, List<CatalogItemVariant>> variantsByItem =
        itemVariants.stream().collect(Collectors.groupingBy(v -> v.getCatalogItem().getId()));
    Map<Long, List<ProductModifierGroup>> groupsByItem =
        itemGroups.stream().collect(Collectors.groupingBy(g -> g.getCatalogItem().getId()));
    Map<Long, List<ProductModifier>> modifiersByGroup =
        itemModifiers.stream().collect(Collectors.groupingBy(m -> m.getGroup().getId()));
    Map<Long, List<ProductIngredient>> ingredientsByProduct =
        ingredientRelations.stream().collect(Collectors.groupingBy(r -> r.getProduct().getId()));

    List<StoreCatalogItemResponse> responseItems =
        items.stream()
            .map(
                item -> {
                  List<StoreCatalogModifierGroupResponse> responseGroups =
                      groupsByItem.getOrDefault(item.getId(), List.of()).stream()
                          .map(
                              group ->
                                  catalogMapper.modifierGroup(
                                      group,
                                      modifiersByGroup
                                          .getOrDefault(group.getId(), List.of())
                                          .stream()
                                          .map(catalogMapper::modifier)
                                          .toList()))
                          .toList();
                  List<StoreCatalogIngredientResponse> responseIngredients =
                      ingredientsByProduct
                          .getOrDefault(item.getProduct().getId(), List.of())
                          .stream()
                          .map(
                              relation ->
                                  catalogMapper.ingredient(
                                      relation,
                                      ingredientText.get(relation.getIngredient().getId())))
                          .toList();
                  return catalogMapper.item(
                      item,
                      productText.get(item.getProduct().getId()),
                      variantsByItem.getOrDefault(item.getId(), List.of()).stream()
                          .map(catalogMapper::variant)
                          .toList(),
                      responseGroups,
                      responseIngredients);
                })
            .toList();
    return catalogMapper.catalog(
        store.getId(),
        store.getCode(),
        store.getName(),
        catalog.getCode(),
        requestedLocale,
        catalog.getCurrency(),
        responseItems,
        dialogueScripts);
  }

  @Override
  @Transactional(readOnly = true)
  public Optional<StoreCatalogResponse> catalogByBuildingId(Long buildingId, String locale) {
    return activeCatalogForBuilding(buildingId)
        .map(
            catalog ->
                loadCatalog(
                    catalog.getStore(), catalog, normalizeCatalogLocale(locale), List.of()));
  }

  @Override
  @Transactional(readOnly = true)
  public boolean hasAccessibleStore(Long buildingId) {
    return accessibleStore(buildingId).isPresent();
  }

  @Override
  @Transactional(readOnly = true)
  public boolean hasActiveCatalogItems(Long buildingId) {
    return activeCatalogForBuilding(buildingId)
        .filter(
            c -> catalogItems.existsByCatalogIdAndProductStatus(c.getId(), ProductStatus.ACTIVE))
        .isPresent();
  }

  private Optional<ShopCatalog> activeCatalogForBuilding(Long buildingId) {
    return accessibleStore(buildingId)
        .flatMap(
            store ->
                catalogs.findByStoreIdAndActiveTrueOrderByCodeAsc(store.getId()).stream()
                    .findFirst());
  }

  private Optional<Store> accessibleStore(Long buildingId) {
    if (buildingId == null) return Optional.empty();
    var store = stores.findByBuildingIdAndActiveTrue(buildingId);
    store.ifPresent(value -> requireWorld(value, currentUser.requireCurrentUserId()));
    return store;
  }

  private String normalizeCatalogLocale(String locale) {
    if (locale == null || locale.isBlank()) {
      return "en-US";
    }
    Locale parsed = Locale.forLanguageTag(locale.trim());
    String normalized =
        parsed.getCountry().isBlank()
            ? switch (parsed.getLanguage().toLowerCase(Locale.ROOT)) {
              case "en" -> "en-US";
              case "vi" -> "vi-VN";
              case "ja" -> "ja-JP";
              case "zh" -> "zh-CN";
              default -> parsed.toLanguageTag();
            }
            : parsed.toLanguageTag();
    if (normalized.equals("und") || normalized.length() > 35) {
      throw invalid("Invalid catalog locale");
    }
    return normalized;
  }

  private Map<Long, ProductTranslation> preferredTranslations(
      List<ProductTranslation> translations, String locale) {
    Map<Long, ProductTranslation> selected = new HashMap<>();
    for (ProductTranslation translation : translations) {
      Long productId = translation.getProduct().getId();
      if (translation.getLocale().equalsIgnoreCase(locale)) {
        selected.put(productId, translation);
      } else {
        selected.putIfAbsent(productId, translation);
      }
    }
    return selected;
  }

  private Map<Long, IngredientTranslation> preferredIngredientTranslations(
      List<IngredientTranslation> translations, String locale) {
    Map<Long, IngredientTranslation> selected = new HashMap<>();
    for (IngredientTranslation translation : translations) {
      Long ingredientId = translation.getIngredient().getId();
      if (translation.getLocale().equalsIgnoreCase(locale)) {
        selected.put(ingredientId, translation);
      } else {
        selected.putIfAbsent(ingredientId, translation);
      }
    }
    return selected;
  }

  @Override
  @Transactional(readOnly = true)
  public List<CatalogResponse> catalogs(Long storeId) {
    requireStore(storeId);
    return catalogs.findByStoreIdAndActiveTrueOrderByCodeAsc(storeId).stream()
        .map(mapper::catalog)
        .toList();
  }

  @Override
  @Transactional(readOnly = true)
  public StorePageResponse<CatalogItemResponse> catalogItems(
      Long storeId, Long catalogId, int page, int size) {
    requireStore(storeId);
    if (page < 0 || size < 1 || size > MAX_PAGE_SIZE) {
      throw invalid("Invalid catalog page");
    }
    var catalog = catalogs.findById(catalogId).orElseThrow(this::missing);
    if (!catalog.isActive() || !catalog.getStore().getId().equals(storeId)) {
      throw missing();
    }
    var result = catalogItems.findPage(catalogId, ProductStatus.ACTIVE, PageRequest.of(page, size));
    return new StorePageResponse<>(
        result.getContent().stream().map(mapper::item).toList(),
        page,
        size,
        result.getTotalElements());
  }

  @Override
  @Transactional(readOnly = true)
  public CatalogItemDetails itemDetails(Long storeId, Long itemId) {
    requireStore(storeId);
    var item = catalogItems.findAvailableInStore(itemId, storeId).orElseThrow(this::missing);
    if (item.getProduct().getStatus() != ProductStatus.ACTIVE) {
      throw missing();
    }
    var itemGroups = groups.findByCatalogItemIdOrderByDisplayOrderAsc(itemId);
    var groupIds = itemGroups.stream().map(ProductModifierGroup::getId).toList();
    var options =
        groupIds.isEmpty()
            ? Map.<Long, List<ProductModifier>>of()
            : modifiers.findByGroupIdInAndAvailableTrueOrderByDisplayOrderAsc(groupIds).stream()
                .collect(Collectors.groupingBy(m -> m.getGroup().getId()));
    return new CatalogItemDetails(
        mapper.item(item),
        variants.findByCatalogItemIdAndAvailableTrue(itemId).stream()
            .filter(v -> v.getVariant().isActive())
            .map(mapper::variant)
            .toList(),
        itemGroups.stream()
            .map(
                g ->
                    new ModifierGroupDetails(
                        mapper.group(g),
                        options.getOrDefault(g.getId(), List.of()).stream()
                            .map(mapper::modifier)
                            .toList()))
            .toList());
  }

  @Override
  @Transactional(readOnly = true)
  public AvailabilityResponse availability(Long storeId, Long itemId, Long itemVariantId) {
    requireStore(storeId);
    ShopCatalogItem item =
        catalogItems.findAvailableInStore(itemId, storeId).orElseThrow(this::missing);
    if (item.getProduct().getStatus() != ProductStatus.ACTIVE) {
      throw missing();
    }
    var offers = variants.findByCatalogItemIdAndAvailableTrue(itemId);
    if ((itemVariantId == null && !offers.isEmpty())
        || (itemVariantId != null
            && offers.stream().noneMatch(v -> v.getId().equals(itemVariantId)))) {
      throw invalid("Select a valid catalog variant");
    }
    if (!item.isStockTracked()) {
      return new AvailabilityResponse(itemId, itemVariantId, true, null);
    }
    long quantity =
        inventory.findStock(itemId, itemVariantId).map(StoreInventory::getQuantity).orElse(0L);
    return new AvailabilityResponse(itemId, itemVariantId, quantity > 0, quantity);
  }

  @Override
  @Transactional(readOnly = true)
  public OrderQuoteResponse quote(Long storeId, List<StoreOrderLineRequest> items) {
    requireStore(storeId);
    PricedOrder priced = price(storeId, items);
    return new OrderQuoteResponse(priced.currency(), priced.total());
  }

  @Override
  @Transactional
  public OrderResponse createOrder(Long storeId, CreateStoreOrderRequest request) {
    if (request == null || !request.confirmed()) {
      throw invalid("Order confirmation is required");
    }
    requireKey(request.requestKey());
    Long playerId = currentUser.requireCurrentUserId();
    Store store = stores.lockActive(storeId).orElseThrow(this::missing);
    requireWorld(store, playerId);
    String fingerprint = fingerprint(request.items());
    var existing =
        orders.findByStoreIdAndPlayerIdAndRequestKey(storeId, playerId, request.requestKey());
    if (existing.isPresent()) {
      if (!existing.get().getRequestFingerprint().equals(fingerprint)) {
        throw conflict("Order request key was used with different items");
      }
      return mapper.order(existing.get());
    }
    PricedOrder priced = price(storeId, request.items());
    StoreOrder order =
        orders.save(
            StoreOrder.builder()
                .store(store)
                .player(currentUser.requireCurrentUser())
                .requestKey(request.requestKey())
                .requestFingerprint(fingerprint)
                .currency(priced.currency())
                .total(priced.total())
                .status(StoreOrderStatus.CONFIRMED)
                .build());
    for (PricedLine line : priced.lines()) {
      StoreOrderItem item =
          orderItems.save(
              StoreOrderItem.builder()
                  .order(order)
                  .store(store)
                  .catalogItem(line.item())
                  .itemVariant(line.variant())
                  .productName(line.item().getProduct().getName())
                  .sku(line.variant() == null ? null : line.variant().getVariant().getSku())
                  .quantity(line.quantity())
                  .stockTracked(line.item().isStockTracked())
                  .unitPrice(line.unitPrice())
                  .lineTotal(line.total())
                  .build());
      order.getItems().add(item);
      for (ProductModifier modifier : line.modifiers()) {
        StoreOrderItemOption option =
            orderOptions.save(
                StoreOrderItemOption.builder()
                    .orderItem(item)
                    .modifier(modifier)
                    .catalogItem(line.item())
                    .optionName(modifier.getName())
                    .priceDelta(modifier.getPriceDelta())
                    .build());
        item.getOptions().add(option);
      }
    }
    return mapper.order(order);
  }

  @Override
  @Transactional(readOnly = true)
  public OrderResponse getOrder(Long orderId) {
    return mapper.order(
        orders
            .findByIdAndPlayerId(orderId, currentUser.requireCurrentUserId())
            .orElseThrow(this::missing));
  }

  @Override
  @Transactional
  public PaymentResponse pay(Long orderId, PaymentRequest request) {
    if (request == null || !request.confirmed()) {
      throw invalid("Payment confirmation is required");
    }
    requireKey(request.requestKey());
    StorePaymentMethod paymentMethod =
        request.paymentMethod() == null ? StorePaymentMethod.GAME_WALLET : request.paymentMethod();
    Long playerId = currentUser.requireCurrentUserId();
    StoreOrder order = orders.lockOwned(orderId, playerId).orElseThrow(this::missing);
    requireWorld(order.getStore(), playerId);
    var existing = payments.findByOrderId(orderId);
    if (existing.isPresent()) {
      StorePayment payment = existing.get();
      if (!payment.getRequestKey().equals(request.requestKey())
          || payment.getPaymentMethod() != paymentMethod) {
        throw conflict("Order already has a different payment");
      }
      return mapper.payment(payment);
    }
    if (order.getStatus() != StoreOrderStatus.CONFIRMED) {
      throw conflict("Order is not payable");
    }
    if (payments.findByRequestKey(request.requestKey()).isPresent()) {
      throw conflict("Payment request key is already used");
    }
    if (paymentMethod == StorePaymentMethod.GAME_WALLET) {
      Map<Long, StockChange> changes = lockOrderStock(order);
      for (StockChange change : changes.values()) {
        if (change.stock().getQuantity() < change.quantity()) {
          throw conflict("Insufficient stock");
        }
      }
      GameWallet wallet =
          wallets.lockWallet(playerId, order.getCurrency()).orElseThrow(this::missing);
      if (wallet.getBalance().compareTo(order.getTotal()) < 0) {
        throw conflict("Insufficient wallet balance");
      }
      for (StockChange change : changes.values()) {
        change.stock().setQuantity(change.stock().getQuantity() - change.quantity());
        movements.save(
            InventoryMovement.builder()
                .inventory(change.stock())
                .order(order)
                .delta(-change.quantity())
                .kind(InventoryMovementKind.SALE)
                .build());
      }
      wallet.setBalance(amount(wallet.getBalance().subtract(order.getTotal())));
    }
    StorePayment payment =
        payments.save(
            StorePayment.builder()
                .order(order)
                .requestKey(request.requestKey())
                .amount(order.getTotal())
                .currency(order.getCurrency())
                .paymentMethod(paymentMethod)
                .status(StorePaymentStatus.PAID)
                .paidAt(Instant.now())
                .build());
    return mapper.payment(payment);
  }

  @Override
  @Transactional
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_STORE_MANAGE + "')")
  public RestockResponse restock(Long inventoryId, RestockRequest request) {
    if (request == null || request.quantity() <= 0) {
      throw invalid("Restock quantity must be positive");
    }
    requireKey(request.requestKey());
    StoreInventory stock = inventory.lockById(inventoryId).orElseThrow(this::missing);
    var existing = movements.findByRequestKey(request.requestKey());
    if (existing.isPresent()) {
      InventoryMovement movement = existing.get();
      if (!movement.getInventory().getId().equals(inventoryId)
          || movement.getKind() != InventoryMovementKind.RESTOCK
          || movement.getDelta() != request.quantity()) {
        throw conflict("Restock request key was used with different details");
      }
      return mapper.restock(movement);
    }
    if (!stock.getCatalogItem().isStockTracked()) {
      throw conflict("This offer does not track stock");
    }
    try {
      stock.setQuantity(Math.addExact(stock.getQuantity(), request.quantity()));
    } catch (ArithmeticException exception) {
      throw invalid("Restock exceeds the supported quantity");
    }
    return mapper.restock(
        movements.save(
            InventoryMovement.builder()
                .inventory(stock)
                .kind(InventoryMovementKind.RESTOCK)
                .delta(request.quantity())
                .requestKey(request.requestKey())
                .build()));
  }

  @Override
  @Transactional
  public OrderResponse cancel(Long orderId) {
    Long playerId = currentUser.requireCurrentUserId();
    StoreOrder order = orders.lockOwned(orderId, playerId).orElseThrow(this::missing);
    requireWorld(order.getStore(), playerId);
    if (order.getStatus() == StoreOrderStatus.CANCELLED) {
      return mapper.order(order);
    }
    if (order.getStatus() != StoreOrderStatus.CONFIRMED) {
      throw conflict("Only confirmed orders can be cancelled");
    }
    var payment = payments.findByOrderId(orderId);
    if (payment.isPresent()
        && payment.get().getStatus() == StorePaymentStatus.PAID
        && payment.get().getPaymentMethod() == StorePaymentMethod.GAME_WALLET) {
      var sales =
          movements.findByOrderIdAndKind(orderId, InventoryMovementKind.SALE).stream()
              .sorted(
                  Comparator.comparing(
                          (InventoryMovement m) -> m.getInventory().getCatalogItem().getId())
                      .thenComparing(
                          m ->
                              m.getInventory().getItemVariant() == null
                                  ? null
                                  : m.getInventory().getItemVariant().getId(),
                          Comparator.nullsFirst(Comparator.naturalOrder())))
              .toList();
      List<StoreInventory> locked = new ArrayList<>();
      for (InventoryMovement sale : sales) {
        locked.add(inventory.lockById(sale.getInventory().getId()).orElseThrow(this::missing));
      }
      GameWallet wallet =
          wallets.lockWallet(playerId, order.getCurrency()).orElseThrow(this::missing);
      for (int index = 0; index < sales.size(); index++) {
        InventoryMovement sale = sales.get(index);
        StoreInventory stock = locked.get(index);
        long restored = Math.negateExact(sale.getDelta());
        stock.setQuantity(Math.addExact(stock.getQuantity(), restored));
        movements.save(
            InventoryMovement.builder()
                .inventory(stock)
                .order(order)
                .delta(restored)
                .kind(InventoryMovementKind.REFUND)
                .build());
      }
      wallet.setBalance(amount(wallet.getBalance().add(payment.get().getAmount())));
      payment.get().setStatus(StorePaymentStatus.REFUNDED);
      payment.get().setRefundedAt(Instant.now());
    } else if (payment.isPresent() && payment.get().getStatus() == StorePaymentStatus.PAID) {
      payment.get().setStatus(StorePaymentStatus.REFUNDED);
      payment.get().setRefundedAt(Instant.now());
    }
    work.findByOrderId(orderId).ifPresent(w -> w.setStatus(NpcWorkStatus.CANCELLED));
    order.setStatus(StoreOrderStatus.CANCELLED);
    return mapper.order(order);
  }

  @Override
  @Transactional
  public OrderResponse collect(Long orderId) {
    Long playerId = currentUser.requireCurrentUserId();
    StoreOrder order = orders.lockOwned(orderId, playerId).orElseThrow(this::missing);
    requireWorld(order.getStore(), playerId);
    if (order.getStatus() == StoreOrderStatus.COMPLETED) {
      return mapper.order(order);
    }
    if (order.getStatus() != StoreOrderStatus.READY) {
      throw conflict("Order is not ready for collection");
    }
    order.setStatus(StoreOrderStatus.COMPLETED);
    return mapper.order(order);
  }

  @Override
  @Transactional
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_STORE_MANAGE + "')")
  public WorkResponse assignWork(Long orderId, AssignWorkRequest request) {
    StoreOrder order = orders.lockOrder(orderId).orElseThrow(this::missing);
    if (order.getStatus() != StoreOrderStatus.CONFIRMED
        || payments
            .findByOrderId(orderId)
            .filter(
                p ->
                    p.getStatus() == StorePaymentStatus.PAID
                        && p.getPaymentMethod() == StorePaymentMethod.GAME_WALLET)
            .isEmpty()) {
      throw conflict("Only paid confirmed orders can be assigned");
    }
    var existing = work.findByOrderId(orderId);
    if (existing.isPresent()) {
      if (existing.get().getAssignment().getId().equals(request.assignmentId())
          && existing.get().getRoutine().getId().equals(request.routineId())) {
        return mapper.work(existing.get());
      }
      throw conflict("Order already has a worker");
    }
    var assignment = assignments.findById(request.assignmentId()).orElseThrow(this::missing);
    var routine = routines.findById(request.routineId()).orElseThrow(this::missing);
    var scene = assignment.getScene();
    Store store = order.getStore();
    Instant now = Instant.now();
    if (!assignment.isActive()
        || !assignment.getNpc().isActive()
        || !routine.isActive()
        || !assignment.getRole().getId().equals(routine.getRole().getId())
        || !assignment.getNpc().getRole().getId().equals(assignment.getRole().getId())
        || !assignment.getNpc().getScene().getId().equals(scene.getId())
        || !Objects.equals(scene.getBuildingId(), store.getBuilding().getId())
        || !scene.getWorld().getId().equals(store.getBuilding().getWorld().getId())
        || (store.getScene() != null && !store.getScene().getId().equals(scene.getId()))
        || (assignment.getZone() != null
            && !assignment.getZone().getScene().getId().equals(scene.getId()))
        || (assignment.getStartAt() != null && now.isBefore(assignment.getStartAt()))
        || (assignment.getEndAt() != null && !now.isBefore(assignment.getEndAt()))) {
      throw invalid("NPC assignment does not serve this store and routine");
    }
    return mapper.work(
        work.save(
            NpcWorkExecution.builder()
                .order(order)
                .assignment(assignment)
                .routine(routine)
                .status(NpcWorkStatus.ASSIGNED)
                .build()));
  }

  @Override
  @Transactional
  @PreAuthorize("hasAuthority('" + PermissionCodes.ADMIN_STORE_MANAGE + "')")
  public WorkResponse updateWork(Long orderId, NpcWorkStatus status) {
    StoreOrder order = orders.lockOrder(orderId).orElseThrow(this::missing);
    NpcWorkExecution execution = work.findByOrderId(orderId).orElseThrow(this::missing);
    if (execution.getStatus() == status) {
      return mapper.work(execution);
    }
    if (execution.getStatus() == NpcWorkStatus.ASSIGNED
        && status == NpcWorkStatus.IN_PROGRESS
        && order.getStatus() == StoreOrderStatus.CONFIRMED) {
      execution.setStatus(status);
      execution.setStartedAt(Instant.now());
      order.setStatus(StoreOrderStatus.PREPARING);
    } else if (execution.getStatus() == NpcWorkStatus.IN_PROGRESS
        && status == NpcWorkStatus.COMPLETED
        && order.getStatus() == StoreOrderStatus.PREPARING) {
      execution.setStatus(status);
      execution.setCompletedAt(Instant.now());
      order.setStatus(StoreOrderStatus.READY);
    } else {
      throw conflict("Invalid work transition");
    }
    return mapper.work(execution);
  }

  @Override
  @Transactional
  public BookingResponse book(Long storeId, BookingRequest request) {
    if (request == null) {
      throw invalid("Booking request is required");
    }
    requireKey(request.requestKey());
    if (request.startAt() == null || request.endAt() == null) {
      throw invalid("Booking requires a time range");
    }
    Instant start = request.startAt().truncatedTo(ChronoUnit.MICROS);
    Instant end = request.endAt().truncatedTo(ChronoUnit.MICROS);
    Long playerId = currentUser.requireCurrentUserId();
    requireStore(storeId);
    var resource = resources.lockResource(request.resourceId(), storeId).orElseThrow(this::missing);
    var object = resource.getObjectInstance();
    if (object != null) {
      Store store = resource.getStoreService().getStore();
      var scene = object.getScene();
      if (!Objects.equals(scene.getBuildingId(), store.getBuilding().getId())
          || !scene.getWorld().getId().equals(store.getBuilding().getWorld().getId())
          || (store.getScene() != null && !store.getScene().getId().equals(scene.getId()))) {
        throw invalid("Resource does not belong to this store");
      }
    }
    var existing = bookings.findByPlayerIdAndRequestKey(playerId, request.requestKey());
    if (existing.isPresent()) {
      ServiceBooking booking = existing.get();
      if (!booking.getResource().getId().equals(request.resourceId())
          || !booking.getStartAt().equals(start)
          || !booking.getEndAt().equals(end)) {
        throw conflict("Booking request key was used with different details");
      }
      return mapper.booking(booking);
    }
    if (!start.isBefore(end) || start.isBefore(Instant.now())) {
      throw invalid("Booking requires a future, nonempty time range");
    }
    if (bookings.existsByResourceIdAndStatusAndStartAtLessThanAndEndAtGreaterThan(
        request.resourceId(), BookingStatus.CONFIRMED, end, start)) {
      throw conflict("Resource is already booked");
    }
    return mapper.booking(
        bookings.save(
            ServiceBooking.builder()
                .resource(resource)
                .player(currentUser.requireCurrentUser())
                .requestKey(request.requestKey())
                .startAt(start)
                .endAt(end)
                .status(BookingStatus.CONFIRMED)
                .build()));
  }

  @Override
  @Transactional
  public BookingResponse cancelBooking(Long bookingId) {
    ServiceBooking booking =
        bookings
            .lockOwned(bookingId, currentUser.requireCurrentUserId())
            .orElseThrow(this::missing);
    booking.setStatus(BookingStatus.CANCELLED);
    return mapper.booking(booking);
  }

  private PricedOrder price(Long storeId, List<StoreOrderLineRequest> requests) {
    if (requests == null
        || requests.isEmpty()
        || requests.size() > MAX_LINES
        || requests.stream().anyMatch(Objects::isNull)) {
      throw invalid("Invalid order lines");
    }
    List<Long> itemIds =
        requests.stream().map(StoreOrderLineRequest::catalogItemId).distinct().toList();
    if (itemIds.contains(null)) {
      throw invalid("Catalog item is required");
    }
    Map<Long, ShopCatalogItem> items =
        catalogItems.findAvailableItems(itemIds, storeId).stream()
            .collect(Collectors.toMap(ShopCatalogItem::getId, Function.identity()));
    if (items.size() != itemIds.size()) {
      throw missing();
    }
    var itemVariants = variants.findByCatalogItemIdInAndAvailableTrue(itemIds);
    Map<Long, CatalogItemVariant> variantMap =
        itemVariants.stream()
            .filter(v -> v.getVariant().isActive())
            .collect(Collectors.toMap(CatalogItemVariant::getId, Function.identity()));
    var itemGroups = groups.findByCatalogItemIdInOrderByDisplayOrderAsc(itemIds);
    Map<Long, List<ProductModifierGroup>> groupsByItem =
        itemGroups.stream().collect(Collectors.groupingBy(g -> g.getCatalogItem().getId()));
    List<Long> modifierIds = new ArrayList<>();
    for (StoreOrderLineRequest request : requests) {
      if (request.modifierIds() == null
          || request.modifierIds().size() > 30
          || request.modifierIds().stream().anyMatch(Objects::isNull)
          || new HashSet<>(request.modifierIds()).size() != request.modifierIds().size()
          || request.quantity() < 1
          || request.quantity() > MAX_QUANTITY) {
        throw invalid("Invalid quantity or modifiers");
      }
      modifierIds.addAll(request.modifierIds());
    }
    Map<Long, ProductModifier> modifierMap =
        modifierIds.isEmpty()
            ? Map.of()
            : modifiers.findAvailableIds(modifierIds.stream().distinct().toList()).stream()
                .collect(Collectors.toMap(ProductModifier::getId, Function.identity()));
    List<PricedLine> lines = new ArrayList<>();
    BigDecimal total = BigDecimal.ZERO;
    String currency = null;
    for (StoreOrderLineRequest request : requests) {
      ShopCatalogItem item = items.get(request.catalogItemId());
      if (item.getProduct().getStatus() != ProductStatus.ACTIVE) {
        throw conflict("Product is not active");
      }
      String itemCurrency = item.getCatalog().getCurrency();
      if (currency != null && !currency.equals(itemCurrency)) {
        throw invalid("An order must use one currency");
      }
      currency = itemCurrency;
      CatalogItemVariant variant =
          request.itemVariantId() == null ? null : variantMap.get(request.itemVariantId());
      boolean hasVariants =
          variantMap.values().stream()
              .anyMatch(v -> v.getCatalogItem().getId().equals(item.getId()));
      if ((variant != null
              && (!variant.getCatalogItem().getId().equals(item.getId())
                  || !variant.getVariant().getProduct().getId().equals(item.getProduct().getId())))
          || (request.itemVariantId() != null && variant == null)
          || (hasVariants && variant == null)) {
        throw invalid("Variant does not belong to this catalog item");
      }
      List<ProductModifier> selected = new ArrayList<>();
      Map<Long, Long> counts = new HashMap<>();
      for (Long modifierId : request.modifierIds()) {
        ProductModifier modifier = modifierMap.get(modifierId);
        if (modifier == null
            || !modifier.getGroup().getCatalogItem().getId().equals(item.getId())) {
          throw invalid("Modifier does not belong to this catalog item");
        }
        selected.add(modifier);
        counts.merge(modifier.getGroup().getId(), 1L, Long::sum);
      }
      for (ProductModifierGroup group : groupsByItem.getOrDefault(item.getId(), List.of())) {
        long count = counts.getOrDefault(group.getId(), 0L);
        if (count < group.getMinSelections() || count > group.getMaxSelections()) {
          throw invalid("Modifier selection count is outside the allowed range");
        }
      }
      BigDecimal unit = variant == null ? item.getUnitPrice() : variant.getUnitPrice();
      for (ProductModifier modifier : selected) {
        unit = unit.add(modifier.getPriceDelta());
      }
      unit = amount(unit);
      BigDecimal lineTotal = amount(unit.multiply(BigDecimal.valueOf(request.quantity())));
      total = amount(total.add(lineTotal));
      lines.add(new PricedLine(item, variant, selected, request.quantity(), unit, lineTotal));
    }
    return new PricedOrder(currency, total, lines);
  }

  private Map<Long, StockChange> lockOrderStock(StoreOrder order) {
    Map<StockKey, Long> quantities = new HashMap<>();
    for (StoreOrderItem item : orderItems.findByOrderIdOrderByIdAsc(order.getId())) {
      if (item.isStockTracked()) {
        StockKey key =
            new StockKey(
                item.getCatalogItem().getId(),
                item.getItemVariant() == null ? null : item.getItemVariant().getId());
        quantities.merge(key, (long) item.getQuantity(), Math::addExact);
      }
    }
    List<StockKey> keys =
        quantities.keySet().stream()
            .sorted(
                Comparator.comparing(StockKey::itemId)
                    .thenComparing(
                        StockKey::variantId, Comparator.nullsFirst(Comparator.naturalOrder())))
            .toList();
    Map<Long, StockChange> result = new LinkedHashMap<>();
    for (StockKey key : keys) {
      StoreInventory stock =
          inventory.lockStock(key.itemId(), key.variantId()).orElseThrow(this::missing);
      result.put(stock.getId(), new StockChange(stock, quantities.get(key)));
    }
    return result;
  }

  private void requireStore(Long storeId) {
    if (storeId == null) {
      throw missing();
    }
    Store store = stores.findById(storeId).filter(Store::isActive).orElseThrow(this::missing);
    requireWorld(store, currentUser.requireCurrentUserId());
  }

  private void requireWorld(Store store, Long playerId) {
    Long worldId =
        worldPresence
            .findWorldIdForUser(playerId)
            .orElseThrow(() -> AppException.of(ErrorCode.FORBIDDEN));
    if (!store.getBuilding().getWorld().getId().equals(worldId)) {
      throw AppException.of(ErrorCode.FORBIDDEN);
    }
  }

  private void requireKey(String key) {
    if (key == null || key.isBlank() || key.length() > 100) {
      throw invalid("Invalid request key");
    }
  }

  private BigDecimal amount(BigDecimal value) {
    if (value == null || value.signum() < 0 || value.compareTo(MAX_AMOUNT) > 0) {
      throw invalid("Invalid monetary amount");
    }
    try {
      return value.setScale(2, RoundingMode.UNNECESSARY);
    } catch (ArithmeticException exception) {
      throw invalid("Invalid monetary precision");
    }
  }

  private String fingerprint(List<StoreOrderLineRequest> items) {
    if (items == null || items.isEmpty() || items.size() > MAX_LINES) {
      throw invalid("Invalid order lines");
    }
    StringBuilder text = new StringBuilder();
    for (StoreOrderLineRequest item : items) {
      if (item == null
          || item.catalogItemId() == null
          || item.modifierIds() == null
          || item.modifierIds().stream().anyMatch(Objects::isNull)) {
        throw invalid("Invalid order line");
      }
      text.append(item.catalogItemId())
          .append(':')
          .append(item.itemVariantId())
          .append(':')
          .append(item.quantity())
          .append(':')
          .append(item.modifierIds().stream().sorted().toList())
          .append(';');
    }
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256")
                  .digest(text.toString().getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException exception) {
      throw new IllegalStateException("SHA-256 unavailable", exception);
    }
  }

  private AppException missing() {
    return AppException.of(ErrorCode.RESOURCE_NOT_FOUND);
  }

  private AppException invalid(String message) {
    return AppException.of(ErrorCode.INVALID_REQUEST, message);
  }

  private AppException conflict(String message) {
    return AppException.of(ErrorCode.STORE_CONFLICT, message);
  }

  private record PricedLine(
      ShopCatalogItem item,
      CatalogItemVariant variant,
      List<ProductModifier> modifiers,
      int quantity,
      BigDecimal unitPrice,
      BigDecimal total) {}

  private record PricedOrder(String currency, BigDecimal total, List<PricedLine> lines) {}

  private record StockKey(Long itemId, Long variantId) {}

  private record StockChange(StoreInventory stock, long quantity) {}
}
