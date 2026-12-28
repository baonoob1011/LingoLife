package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ProductVariant;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductVariantRepository extends JpaRepository<ProductVariant, Long> {}
