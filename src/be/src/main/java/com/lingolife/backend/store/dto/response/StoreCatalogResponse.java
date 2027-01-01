package com.lingolife.backend.store.dto.response;

import com.lingolife.backend.npc.dto.response.NpcDialogueScriptResponse;
import java.util.List;

public record StoreCatalogResponse(
    Long storeId,
    String storeCode,
    String storeName,
    String catalogCode,
    String locale,
    String currency,
    List<StoreCatalogItemResponse> items,
    List<NpcDialogueScriptResponse> dialogueScripts) {}
