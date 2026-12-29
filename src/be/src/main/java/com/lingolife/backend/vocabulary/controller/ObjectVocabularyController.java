package com.lingolife.backend.vocabulary.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.vocabulary.dto.response.ObjectVocabularyResponse;
import com.lingolife.backend.vocabulary.service.ObjectVocabularyService;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/interior/scenes/{sceneId}/objects")
@RequiredArgsConstructor
@Validated
@PreAuthorize("hasAuthority('" + PermissionCodes.WORLD_ENTER + "')")
public class ObjectVocabularyController extends BaseController {
  private final ObjectVocabularyService vocabularyService;

  @GetMapping("/{objectCode}/vocabulary")
  public ResponseEntity<ApiResponse<ObjectVocabularyResponse>> findByObjectCode(
      @PathVariable("sceneId") @Positive Long sceneId,
      @PathVariable("objectCode") @Size(max = 100) @Pattern(regexp = "[A-Z0-9_-]+")
          String objectCode,
      @RequestParam(defaultValue = "en-US") String learningLanguage,
      @RequestParam(defaultValue = "vi") String nativeLanguage) {
    return ok(
        vocabularyService.findBySceneIdAndObjectCode(
            sceneId, objectCode, learningLanguage, nativeLanguage));
  }
}
