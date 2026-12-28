package com.lingolife.backend.store.entity;

import com.lingolife.backend.common.entity.BaseEntity;
import com.lingolife.backend.user.entity.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import java.math.BigDecimal;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(
    name = "game_wallets",
    uniqueConstraints = {@UniqueConstraint(columnNames = {"player_id", "currency"})})
@Getter
@Setter
@Builder
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
public class GameWallet extends BaseEntity {
  @ManyToOne(fetch = FetchType.LAZY, optional = false)
  @JoinColumn(name = "player_id", nullable = false)
  private User player;

  @JdbcTypeCode(SqlTypes.CHAR)
  @Column(name = "currency", nullable = false, columnDefinition = "char(3)")
  private String currency;

  @Column(name = "balance", nullable = false, precision = 12, scale = 2)
  private BigDecimal balance;
}
