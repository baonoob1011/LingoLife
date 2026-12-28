package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.GameWallet;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface GameWalletRepository extends JpaRepository<GameWallet, Long> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select w from GameWallet w where w.player.id = :playerId and w.currency = :currency")
  Optional<GameWallet> lockWallet(
      @Param("playerId") Long playerId, @Param("currency") String currency);
}
