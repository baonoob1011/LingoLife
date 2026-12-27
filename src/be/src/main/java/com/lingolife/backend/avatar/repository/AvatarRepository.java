package com.lingolife.backend.avatar.repository;

import com.lingolife.backend.avatar.entity.Avatar;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AvatarRepository extends JpaRepository<Avatar, Long> {

  Optional<Avatar> findByCode(String code);

  Optional<Avatar> findByIdAndActiveTrue(Long id);

  List<Avatar> findAllByActiveTrueOrderByIdAsc();
}
