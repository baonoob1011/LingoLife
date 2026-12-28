package com.lingolife.backend.interior.service;

import com.lingolife.backend.interior.dto.response.InteriorLayoutResponse;

public interface InteriorLayoutService {
  InteriorLayoutResponse findLayout(Long sceneId);
}
