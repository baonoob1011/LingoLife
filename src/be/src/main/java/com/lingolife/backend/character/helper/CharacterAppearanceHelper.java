package com.lingolife.backend.character.helper;

import com.lingolife.backend.character.entity.CharacterAppearance;
import java.util.Objects;
import org.springframework.stereotype.Component;

@Component
public class CharacterAppearanceHelper {

  public void updateColors(CharacterAppearance appearance, String skinColor, String eyeColor) {
    Objects.requireNonNull(appearance, "appearance");
    if (!isHexColor(skinColor) || !isHexColor(eyeColor)) {
      throw new IllegalArgumentException("Colors must use #RRGGBB format");
    }
    appearance.setSkinColor(skinColor);
    appearance.setEyeColor(eyeColor);
  }

  public void validateColors(CharacterAppearance appearance) {
    if (appearance == null
        || !isHexColor(appearance.getSkinColor())
        || !isHexColor(appearance.getEyeColor())) {
      throw new IllegalStateException("Colors must use #RRGGBB format");
    }
  }

  private boolean isHexColor(String color) {
    return color != null && color.matches("#[0-9a-fA-F]{6}");
  }
}
