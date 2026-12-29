package com.lingolife.backend.vocabulary.helper;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.List;
import org.junit.jupiter.api.Test;

class LanguageTagsTest {
  private final LanguageTags tags = new LanguageTags();

  @Test
  void normalizesBcp47AndFallsBackInOrder() {
    assertEquals("zh-Hans", tags.normalize("zh-hans"));
    assertEquals(List.of("en-US", "en"), tags.fallback("en-us", "en"));
    assertEquals(List.of("ja-JP", "ja", "en"), tags.fallback("ja-jp", "en"));
  }

  @Test
  void rejectsMissingTags() {
    assertThrows(IllegalArgumentException.class, () -> tags.normalize(" "));
  }
}
