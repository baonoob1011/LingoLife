package com.lingolife.backend.store.repository;

import com.lingolife.backend.store.entity.ServiceDefinition;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ServiceDefinitionRepository extends JpaRepository<ServiceDefinition, Long> {}
