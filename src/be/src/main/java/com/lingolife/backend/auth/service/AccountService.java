package com.lingolife.backend.auth.service;

import com.lingolife.backend.auth.dto.request.RegisterRequest;
import com.lingolife.backend.auth.dto.request.UpdateProfileRequest;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import com.lingolife.backend.auth.entity.User;
import com.lingolife.backend.auth.exception.AuthException;
import com.lingolife.backend.auth.mapper.AccountMapper;
import com.lingolife.backend.auth.repository.AccountRepository;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService {
  private final AccountRepository repository;
  private final PasswordEncoder passwords;
  private final AccountMapper mapper;

  public AccountService(
      AccountRepository repository, PasswordEncoder passwords, AccountMapper mapper) {
    this.repository = repository;
    this.passwords = passwords;
    this.mapper = mapper;
  }

  @Transactional
  public AccountResponse register(RegisterRequest request) {
    OffsetDateTime now = OffsetDateTime.now(ZoneOffset.UTC);
    User user =
        new User(
            UUID.randomUUID(),
            request.email().strip().toLowerCase(Locale.ROOT),
            request.username(),
            passwords.encode(request.password()),
            request.displayName().strip(),
            "ACTIVE",
            "USER".equals(request.role()) ? "NOT_REQUIRED" : "PENDING",
            false,
            now);
    repository.insert(user, now);
    if (repository.assignRole(user.id(), request.role()) != 1) {
      throw new IllegalStateException("Registration role is missing");
    }
    return mapper.toResponse(user, repository.roles(user.id()));
  }

  @Transactional(readOnly = true)
  public AccountResponse account(UUID id) {
    User user =
        repository
            .findById(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AuthException::unauthorized);
    return mapper.toResponse(user, repository.roles(id));
  }

  @Transactional
  public AccountResponse updateProfile(UUID id, UpdateProfileRequest request) {
    User current =
        repository
            .findByIdForUpdate(id)
            .filter(User::canAuthenticate)
            .orElseThrow(AuthException::unauthorized);
    String username = request.username();
    String displayName = request.displayName().strip();
    if (current.username().equals(username) && current.displayName().equals(displayName)) {
      return mapper.toResponse(current, repository.roles(id));
    }
    if (repository.usernameExistsForOtherUser(username, id)) {
      throw usernameConflict();
    }
    User updated;
    try {
      updated =
          repository.updateProfile(id, username, displayName, OffsetDateTime.now(ZoneOffset.UTC));
    } catch (DuplicateKeyException duplicate) {
      // A concurrent registration/profile update can win after the precheck; the unique index is
      // final.
      throw usernameConflict();
    }
    return mapper.toResponse(updated, repository.roles(id));
  }

  private AuthException usernameConflict() {
    return new AuthException(HttpStatus.CONFLICT, "USERNAME_EXISTS", "Username is already in use");
  }

  @Transactional(readOnly = true)
  public List<String> sessionRoles(UUID sessionId, UUID userId) {
    if (!repository.isSessionActive(sessionId, userId)) {
      throw AuthException.unauthorized();
    }
    return repository.roles(userId);
  }
}
