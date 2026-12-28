package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProductRepository extends JpaRepository<Product, Long> {}
