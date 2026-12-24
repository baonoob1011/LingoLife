package com.lingolife.backend.auth.repository;

import com.lingolife.backend.auth.entity.SecurityAuditLogEntity;
import org.springframework.data.jpa.repository.JpaRepository;

interface SecurityAuditLogJpaRepository extends JpaRepository<SecurityAuditLogEntity, Long> {}
