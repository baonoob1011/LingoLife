package com.lingolife.backend.multiplayer.ws;

import com.lingolife.backend.multiplayer.ws.WsTicketService.TicketPayload;
import java.net.URI;
import java.util.Map;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;
import org.springframework.web.util.UriComponentsBuilder;

/** Authenticates WebSocket upgrades by atomically consuming a short-lived single-use ticket. */
@Component
@RequiredArgsConstructor
public class WorldHandshakeInterceptor implements HandshakeInterceptor {

  public static final String ATTR_TICKET_PAYLOAD = "wsTicketPayload";

  private final WsTicketService wsTicketService;

  @Override
  public boolean beforeHandshake(
      ServerHttpRequest request,
      ServerHttpResponse response,
      WebSocketHandler wsHandler,
      Map<String, Object> attributes) {
    URI uri = request.getURI();
    String ticket = UriComponentsBuilder.fromUri(uri).build().getQueryParams().getFirst("ticket");
    Optional<TicketPayload> payload = wsTicketService.consumeTicket(ticket);
    if (payload.isEmpty()) {
      response.setStatusCode(HttpStatus.UNAUTHORIZED);
      return false;
    }
    attributes.put(ATTR_TICKET_PAYLOAD, payload.get());
    return true;
  }

  @Override
  public void afterHandshake(
      ServerHttpRequest request,
      ServerHttpResponse response,
      WebSocketHandler wsHandler,
      Exception exception) {
    // No post-handshake state required.
  }
}
