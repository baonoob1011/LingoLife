package com.lingolife.backend.admin.service;

import com.lingolife.backend.admin.dto.response.AdminNpcKnowledgeResponse;
import com.lingolife.backend.admin.dto.response.AdminNpcResponse;
import java.util.List;

public interface AdminNpcService {

  List<AdminNpcResponse> listNpcs();

  List<AdminNpcKnowledgeResponse> listKnowledge();
}
