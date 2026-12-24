package com.lingolife.backend.grabbike.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Configuration;

@Configuration
@ConfigurationProperties(prefix = "grabbike")
@Getter
@Setter
public class GrabBikeProperties {
  private int baseFareVnd = 15000;
  private int perMeterVnd = 350;
  private int minFareVnd = 15000;
  private int roundStepVnd = 1000;
  private double aoiRadius = 45.0;
}
