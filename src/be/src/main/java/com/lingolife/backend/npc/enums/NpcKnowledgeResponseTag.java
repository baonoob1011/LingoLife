package com.lingolife.backend.npc.enums;

public enum NpcKnowledgeResponseTag {
  CATALOG_REPLY("response:catalog-reply"),
  CATALOG_ITEM("response:catalog-item"),
  CATALOG_AVAILABLE("response:catalog-available"),
  CATALOG_UNAVAILABLE("response:catalog-unavailable"),
  INGREDIENT_REPLY("response:ingredient-reply"),
  INGREDIENT_CLARIFY("response:ingredient-clarify");

  private final String code;

  NpcKnowledgeResponseTag(String code) {
    this.code = code;
  }

  public boolean matches(String tag) {
    return tag != null && code.equalsIgnoreCase(tag);
  }
}
