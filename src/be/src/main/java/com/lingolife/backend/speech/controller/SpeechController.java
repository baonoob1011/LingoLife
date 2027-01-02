package com.lingolife.backend.speech.controller;

import com.lingolife.backend.common.controller.BaseController;
import com.lingolife.backend.common.dto.response.ApiResponse;
import com.lingolife.backend.permission.constant.PermissionCodes;
import com.lingolife.backend.speech.dto.request.SynthesizeRequest;
import com.lingolife.backend.speech.dto.request.TranscribeRequest;
import com.lingolife.backend.speech.dto.response.SpeechResponse;
import com.lingolife.backend.speech.service.SpeechService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/speech")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('" + PermissionCodes.SPEECH_USE + "')")
public class SpeechController extends BaseController {
  private final SpeechService speech;

  @PostMapping("/transcribe")
  public ResponseEntity<ApiResponse<SpeechResponse>> transcribe(
      @Valid @RequestBody TranscribeRequest request) {
    return ok(speech.transcribe(request));
  }

  @PostMapping("/synthesize")
  public ResponseEntity<ApiResponse<SpeechResponse>> synthesize(
      @Valid @RequestBody SynthesizeRequest request) {
    return ok(speech.synthesize(request));
  }
}
