package com.lingolife.backend.npc.enums;

public enum NpcKnowledgeCategory {
  UNKNOWN_QUESTION("UNKNOWN_QUESTION"),
  CATALOG_QUERY("CATALOG_QUERY"),
  CATALOG_INGREDIENT_QUERY("CATALOG_INGREDIENT_QUERY"),
  CATALOG_BOUNDARY("CATALOG_BOUNDARY"),
  DIALOGUE_RESPONSE_TEMPLATE_CATALOG("DIALOGUE_RESPONSE_TEMPLATE_CATALOG"),
  DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM("DIALOGUE_RESPONSE_TEMPLATE_CATALOG_ITEM"),
  DIALOGUE_RESPONSE_LABEL("DIALOGUE_RESPONSE_LABEL"),
  DIALOGUE_SCRIPT_PREFIX("DIALOGUE_SCRIPT_");

  private final String code;

  NpcKnowledgeCategory(String code) {
    this.code = code;
  }

  public boolean matches(String category) {
    return category != null && code.equalsIgnoreCase(category);
  }

  public boolean matchesPrefix(String category) {
    return category != null && category.regionMatches(true, 0, code, 0, code.length());
  }
}
