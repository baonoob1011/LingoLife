package com.lingolife.backend.player.repository;


import com.lingolife.backend.avatar.entity.Avatar;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface AvatarRepository
        extends JpaRepository<Avatar, Long> {

    Optional<Avatar> findByCode(String code);

    List<Avatar> findAllByActiveTrue();
}