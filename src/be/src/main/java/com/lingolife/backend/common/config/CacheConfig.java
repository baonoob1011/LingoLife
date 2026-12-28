package com.lingolife.backend.common.config;

import com.github.benmanes.caffeine.cache.Caffeine;
import java.time.Duration;
import org.springframework.cache.CacheManager;
import org.springframework.cache.caffeine.CaffeineCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CacheConfig {

  public static final String CACHE_AVATARS = "avatars";

  public static final String CACHE_SCENES = "scenes";

  public static final String CACHE_SPAWN_POINTS = "spawnPoints";

  public static final String CACHE_USER_PERMISSIONS = "userPermissions";

  @Bean
  CacheManager cacheManager() {
    CaffeineCacheManager manager =
        new CaffeineCacheManager(
            CACHE_AVATARS, CACHE_SCENES, CACHE_SPAWN_POINTS, CACHE_USER_PERMISSIONS);
    manager.setCaffeine(
        Caffeine.newBuilder()
            .maximumSize(500)
            .expireAfterWrite(Duration.ofMinutes(10))
            .recordStats());
    return manager;
  }
}
