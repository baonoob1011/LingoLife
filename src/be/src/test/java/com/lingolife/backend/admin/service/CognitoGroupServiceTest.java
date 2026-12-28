package com.lingolife.backend.admin.service;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.admin.service.impl.CognitoGroupServiceImpl;
import com.lingolife.backend.auth.config.CognitoProperties;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.services.cognitoidentityprovider.CognitoIdentityProviderClient;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminAddUserToGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminListGroupsForUserResponse;
import software.amazon.awssdk.services.cognitoidentityprovider.model.AdminRemoveUserFromGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.CreateGroupRequest;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GroupExistsException;
import software.amazon.awssdk.services.cognitoidentityprovider.model.GroupType;
import software.amazon.awssdk.services.cognitoidentityprovider.model.UpdateGroupRequest;

class CognitoGroupServiceTest {

  private final CognitoIdentityProviderClient cognito = mock(CognitoIdentityProviderClient.class);

  private final CognitoProperties properties =
      new CognitoProperties("ap-southeast-1", "pool-123", "client-123", "", "issuer", "jwks");

  private final CognitoGroupServiceImpl service = new CognitoGroupServiceImpl(cognito, properties);

  @Test
  void ensureGroupUpdatesWhenGroupAlreadyExists() {
    when(cognito.createGroup(any(CreateGroupRequest.class)))
        .thenThrow(GroupExistsException.builder().message("exists").build());

    service.ensureGroup("MODERATOR", "Content mod");

    verify(cognito).updateGroup(any(UpdateGroupRequest.class));
  }

  @Test
  void syncUserGroupsAddsMissingAndRemovesStaleGroups() {
    when(cognito.adminListGroupsForUser(any(AdminListGroupsForUserRequest.class)))
        .thenReturn(
            AdminListGroupsForUserResponse.builder()
                .groups(
                    List.of(
                        GroupType.builder().groupName("PLAYER").build(),
                        GroupType.builder().groupName("OLD_ROLE").build()))
                .build());

    service.syncUserGroups("user@test.com", Set.of("PLAYER", "MODERATOR"));

    verify(cognito)
        .adminAddUserToGroup(
            AdminAddUserToGroupRequest.builder()
                .userPoolId("pool-123")
                .username("user@test.com")
                .groupName("MODERATOR")
                .build());
    verify(cognito)
        .adminRemoveUserFromGroup(
            AdminRemoveUserFromGroupRequest.builder()
                .userPoolId("pool-123")
                .username("user@test.com")
                .groupName("OLD_ROLE")
                .build());
  }
}
