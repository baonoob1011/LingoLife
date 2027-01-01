package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ProductIngredient;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ProductIngredientRepository extends JpaRepository<ProductIngredient, Long> {
  @Query(
      "select relation from ProductIngredient relation join fetch relation.ingredient "
          + "where relation.product.id in :productIds order by relation.id")
  List<ProductIngredient> findByProductIdInWithIngredient(
      @Param("productIds") Collection<Long> productIds);
}
