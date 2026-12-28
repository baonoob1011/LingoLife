package com.lingolife.backend.multiplayer.config;

import com.lingolife.backend.multiplayer.ws.GameWebSocketHandler;
import com.lingolife.backend.multiplayer.ws.WorldHandshakeInterceptor;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

@Configuration
@EnableWebSocket
@RequiredArgsConstructor
public class WebSocketConfig implements WebSocketConfigurer {

  private final GameWebSocketHandler gameWebSocketHandler;

  private final WorldHandshakeInterceptor handshakeInterceptor;

  private final MultiplayerProperties properties;

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    registry
        .addHandler(gameWebSocketHandler, "/ws/world")
        .addInterceptors(handshakeInterceptor)
        .setAllowedOrigins(properties.resolvedAllowedOrigins().toArray(String[]::new));
  }

  @Bean
  ServletServerContainerFactoryBean createWebSocketContainer() {
    ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
    container.setMaxTextMessageBufferSize(Math.max(4096, properties.maxPayloadBytes() * 2));
    container.setMaxBinaryMessageBufferSize(4096);
    return container;
  }
}
