package com.lingolife.backend.provisioning.service;

import com.lingolife.backend.provisioning.dto.response.PlayerBootstrapResponse;

public interface PlayerProvisioningService {

  PlayerBootstrapResponse provisionOrLoad(String cognitoSub, String email, String displayName);
}
