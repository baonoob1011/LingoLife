package com.lingolife.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;
import org.springframework.cache.annotation.EnableCaching;

@SpringBootApplication
@EnableCaching
@ConfigurationPropertiesScan
public class LingoLifeBackendApplication {
  public static void main(String[] args) {
    SpringApplication.run(LingoLifeBackendApplication.class, args);
  }
}
