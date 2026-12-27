package com.lingolife.backend.admin.service;

import java.util.Set;

public interface CognitoGroupService {

  void ensureGroup(String groupName, String description);

  void updateGroup(String groupName, String description);

  void deleteGroup(String groupName);

  void syncUserGroups(String username, Set<String> targetGroupNames);
}
