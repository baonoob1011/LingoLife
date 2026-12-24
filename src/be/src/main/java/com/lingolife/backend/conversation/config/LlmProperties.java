package com.lingolife.backend.conversation.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/** Externalized LLM provider settings bound from {@code lingolife.llm.*}. */
@ConfigurationProperties(prefix = "lingolife.llm")
public record LlmProperties(
    String provider,
    String apiUrl,
    String apiKey,
    String model,
    double temperature,
    int timeoutSeconds,
    int maxOutputTokens,
    int thinkingBudget,
    int maxRequestsPerMinutePerPlayer) {

  private static final double DEFAULT_TEMPERATURE = 0.55;
  private static final int DEFAULT_TIMEOUT_SECONDS = 15;
  private static final int DEFAULT_MAX_OUTPUT_TOKENS = 380;
  private static final int DEFAULT_MAX_RPM = 20;

  public boolean isRemoteGeminiEnabled() {
    boolean providerEnabled = provider == null || !"local".equalsIgnoreCase(provider.trim());
    return providerEnabled && apiKey != null && !apiKey.isBlank();
  }

  public double effectiveTemperature() {
    return (temperature > 0.0 && temperature <= 2.0) ? temperature : DEFAULT_TEMPERATURE;
  }

  public int effectiveTimeoutSeconds() {
    return timeoutSeconds > 0 ? timeoutSeconds : DEFAULT_TIMEOUT_SECONDS;
  }

  public int effectiveMaxOutputTokens() {
    return maxOutputTokens > 0 ? maxOutputTokens : DEFAULT_MAX_OUTPUT_TOKENS;
  }

  public int effectiveMaxRpm() {
    return maxRequestsPerMinutePerPlayer > 0 ? maxRequestsPerMinutePerPlayer : DEFAULT_MAX_RPM;
  }

  /** Never expose plaintext {@code apiKey} in logs, diagnostics, or actuator dumps. */
  @Override
  public String toString() {
    return "LlmProperties[provider="
        + provider
        + ", apiUrl="
        + apiUrl
        + ", apiKey="
        + (apiKey != null && !apiKey.isBlank() ? "[REDACTED]" : "[EMPTY]")
        + ", model="
        + model
        + ", temperature="
        + effectiveTemperature()
        + ", timeoutSeconds="
        + effectiveTimeoutSeconds()
        + ", maxOutputTokens="
        + effectiveMaxOutputTokens()
        + ", thinkingBudget="
        + thinkingBudget
        + ", maxRequestsPerMinutePerPlayer="
        + effectiveMaxRpm()
        + "]";
  }
}
