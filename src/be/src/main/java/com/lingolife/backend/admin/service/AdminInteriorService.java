package com.lingolife.backend.admin.service;

import com.lingolife.backend.admin.dto.request.InteriorObjectRequest;
import com.lingolife.backend.interior.dto.response.InteriorDefinitionResponse;
import com.lingolife.backend.interior.dto.response.InteriorInstanceResponse;
import java.util.List;

public interface AdminInteriorService {
  List<InteriorDefinitionResponse> definitions();

  InteriorInstanceResponse create(Long sceneId, InteriorObjectRequest request);

  InteriorInstanceResponse update(Long sceneId, Long objectId, InteriorObjectRequest request);

  void deactivate(Long sceneId, Long objectId, Long version);
}
