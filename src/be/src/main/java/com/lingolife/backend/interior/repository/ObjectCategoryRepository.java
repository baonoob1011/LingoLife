package com.lingolife.backend.interior.repository;

import com.lingolife.backend.interior.entity.ObjectCategory;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ObjectCategoryRepository extends JpaRepository<ObjectCategory, Long> {

  Optional<ObjectCategory> findByCode(String code);
}
