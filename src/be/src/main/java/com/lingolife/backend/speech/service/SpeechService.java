package com.lingolife.backend.speech.service;

import com.lingolife.backend.speech.dto.request.SynthesizeRequest;
import com.lingolife.backend.speech.dto.request.TranscribeRequest;
import com.lingolife.backend.speech.dto.response.SpeechResponse;

public interface SpeechService {
  SpeechResponse transcribe(TranscribeRequest request);

  SpeechResponse synthesize(SynthesizeRequest request);
}
