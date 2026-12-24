package com.lingolife.backend.auth.mapper;

import com.lingolife.backend.auth.domain.User;
import com.lingolife.backend.auth.dto.response.AccountOverview;
import com.lingolife.backend.auth.dto.response.AccountResponse;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(componentModel = "spring")
public interface AccountMapper {
  AccountResponse toResponse(AccountOverview account);

  @Mapping(target = "roles", source = "roles")
  AccountResponse toResponse(User user, List<String> roles);
}
