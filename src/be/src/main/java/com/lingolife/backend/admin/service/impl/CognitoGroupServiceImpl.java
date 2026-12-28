package com.lingolife.backend.admin.service.impl;

import com.lingolife.backend.admin.service.CognitoGroupService;
import com.lingolife.backend.auth.config.CognitoProperties;
import com.lingolife.backend.common.enums.ErrorCode;
import com.lingolife.backend.common.exception.AppException;
import java.util.HashSet;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.core.exception.SdkClientException;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminRemoveUserFromGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CognitoIdentityProviderException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CreateGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.DeleteGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GroupExistsException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GroupType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.ResourceNotFoundException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UpdateGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UserNotFoundException;

@Service
@RequiredArgsConstructor
public class CognitoGroupServiceImpl implements CognitoGroupService {

  private static final Logger LOG = LoggerFactory.getLogger(CognitoGroupServiceImpl.class);

  private final CognitoIdentityProviderClient cognito;

  private final CognitoProperties cognitoProperties;

  @Override
  public void ensureGroup(String groupName, String description) {
    String userPoolId = requireUserPoolId();
    try {
      cognito.createGroup(
          CreateGroupRequest.builder()
              .userPoolId(userPoolId)
              .groupName(groupName)
              .description(normalizeDescription(description))
              .build());
      LOG.info("Created Cognito group '{}'", groupName);
    } catch (GroupExistsException exists) {
      updateGroup(groupName, description);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error("Failed to create Cognito group '{}': {}", groupName, ex.getMessage());
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
  }

  @Override
  public void updateGroup(String groupName, String description) {
    String userPoolId = requireUserPoolId();
    try {
      cognito.updateGroup(
          UpdateGroupRequest.builder()
              .userPoolId(userPoolId)
              .groupName(groupName)
              .description(normalizeDescription(description))
              .build());
      LOG.info("Updated Cognito group '{}'", groupName);
    } catch (ResourceNotFoundException notFound) {
      ensureGroup(groupName, description);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error("Failed to update Cognito group '{}': {}", groupName, ex.getMessage());
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
  }

  @Override
  public void deleteGroup(String groupName) {
    String userPoolId = requireUserPoolId();
    try {
      cognito.deleteGroup(
          DeleteGroupRequest.builder().userPoolId(userPoolId).groupName(groupName).build());
      LOG.info("Deleted Cognito group '{}'", groupName);
    } catch (ResourceNotFoundException notFound) {
      LOG.debug("Cognito group '{}' already absent during delete", groupName);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error("Failed to delete Cognito group '{}': {}", groupName, ex.getMessage());
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
  }

  @Override
  public void syncUserGroups(String username, Set<String> targetGroupNames) {
    String userPoolId = requireUserPoolId();
    try {
      Set<String> currentGroups = listCurrentGroups(userPoolId, username);

      for (String groupName : targetGroupNames) {
        if (!currentGroups.contains(groupName)) {
          cognito.adminAddUserToGroup(
              AdminAddUserToGroupRequest.builder()
                  .userPoolId(userPoolId)
                  .username(username)
                  .groupName(groupName)
                  .build());
        }
      }

      for (String existingGroup : currentGroups) {
        if (!targetGroupNames.contains(existingGroup)) {
          cognito.adminRemoveUserFromGroup(
              AdminRemoveUserFromGroupRequest.builder()
                  .userPoolId(userPoolId)
                  .username(username)
                  .groupName(existingGroup)
                  .build());
        }
      }
      LOG.info("Synced Cognito groups for username={} to {}", username, targetGroupNames);
    } catch (UserNotFoundException notFound) {
      LOG.warn(
          "User '{}' not found in Cognito while syncing groups {}; skipping Cognito sync",
          username,
          targetGroupNames);
    } catch (CognitoIdentityProviderException | SdkClientException ex) {
      LOG.error("Failed to sync Cognito groups for username={}: {}", username, ex.getMessage());
      throw new AppException(ErrorCode.IDENTITY_PROVIDER_UNAVAILABLE);
    }
  }

  private Set<String> listCurrentGroups(String userPoolId, String username) {
    Set<String> groups = new HashSet<>();
    String nextToken = null;
    do {
      AdminListGroupsForUserRequest.Builder req =
          AdminListGroupsForUserRequest.builder().userPoolId(userPoolId).username(username);
      if (nextToken != null) {
        req.nextToken(nextToken);
      }
      AdminListGroupsForUserResponse response = cognito.adminListGroupsForUser(req.build());
      if (response.groups() != null) {
        for (GroupType group : response.groups()) {
          if (group.groupName() != null) {
            groups.add(group.groupName());
          }
        }
      }
      nextToken = response.nextToken();
    } while (nextToken != null && !nextToken.isBlank());
    return groups;
  }

  private String requireUserPoolId() {
    String poolId = cognitoProperties.userPoolId();
    if (poolId == null || poolId.isBlank()) {
      throw new AppException(ErrorCode.IDENTITY_CLIENT_UNAVAILABLE);
    }
    return poolId;
  }

  private static String normalizeDescription(String description) {
    if (description == null || description.isBlank()) {
      return "";
    }
    String trimmed = description.trim();
    return trimmed.length() > 2048 ? trimmed.substring(0, 2048) : trimmed;
  }
}
