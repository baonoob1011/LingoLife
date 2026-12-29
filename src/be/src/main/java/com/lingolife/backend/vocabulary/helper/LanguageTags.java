package com.lingolife.backend.vocabulary.helper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.springframework.stereotype.Component;

@Component
public class LanguageTags {
  public String normalize(String tag) {
    if (tag == null || tag.isBlank()) {
      throw new IllegalArgumentException("Language tag is required");
    }
    Locale locale = new Locale.Builder().setLanguageTag(tag.trim()).build();
    String normalized = locale.toLanguageTag();
    if (normalized.equals("und") || normalized.length() > 35) {
      throw new IllegalArgumentException("Invalid language tag");
    }
    return normalized;
  }

  public List<String> fallback(String requested, String defaultTag) {
    String tag = normalize(requested);
    String fallback = normalize(defaultTag);
    List<String> tags = new ArrayList<>();
    tags.add(tag);
    String language = Locale.forLanguageTag(tag).getLanguage();
    if (!tags.contains(language)) tags.add(language);
    if (!tags.contains(fallback)) tags.add(fallback);
    return tags;
  }
}
