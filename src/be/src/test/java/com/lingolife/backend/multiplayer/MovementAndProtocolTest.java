package com.lingolife.backend.multiplayer;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.lingolife.backend.interior.domain.InteriorCollider;
import com.lingolife.backend.multiplayer.config.MultiplayerProperties;
import com.lingolife.backend.multiplayer.domain.MovementState;
import com.lingolife.backend.multiplayer.domain.PlayerInputCommand;
import com.lingolife.backend.multiplayer.domain.PlayerRuntimeState;
import com.lingolife.backend.multiplayer.simulation.MovementProcessor;
import com.lingolife.backend.multiplayer.simulation.MovementValidator;
import com.lingolife.backend.multiplayer.ws.PlayerSessionManager;
import com.lingolife.backend.multiplayer.ws.WorldHandshakeInterceptor;
import com.lingolife.backend.multiplayer.ws.WsTicketService;
import com.lingolife.backend.world.dto.response.SceneResponse;
import com.lingolife.backend.world.enums.SceneType;
import java.net.URI;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.WebSocketSession;
import tools.jackson.databind.json.JsonMapper;

class MovementAndProtocolTest {

  private final MultiplayerProperties props = MultiplayerProperties.defaults();

  private final MovementValidator validator = new MovementValidator();

  private final MovementProcessor processor = new MovementProcessor(validator, props);

  private final SceneResponse scene =
      new SceneResponse(
          1L,
          1L,
          "maple-street",
          "Maple Street",
          SceneType.OUTDOOR,
          true,
          -20,
          -5,
          -20,
          20,
          20,
          20);

  @Test
  void rejectsNaNInfinityAndStaleSequenceInputs() {
    assertFalse(
        validator.isValidInput(new PlayerInputCommand(1, Double.NaN, 0, false, false, 0, 0), 0));
    assertFalse(
        validator.isValidInput(
            new PlayerInputCommand(1, 0, Double.POSITIVE_INFINITY, false, false, 0, 0), 0));
    assertFalse(
        validator.isValidInput(
            new PlayerInputCommand(1, 0, 0, false, false, Double.NEGATIVE_INFINITY, 0), 0));
    assertFalse(validator.isValidInput(new PlayerInputCommand(5, 1, 0, false, false, 0, 0), 5));
    assertTrue(validator.isValidInput(new PlayerInputCommand(6, 1, 0, false, false, 0, 0), 5));
  }

  @Test
  void authoritativeMovementClampsSpeedAndSceneBoundsAndHandlesJump() {
    PlayerRuntimeState state =
        new PlayerRuntimeState(
            1L,
            1L,
            "Alice",
            "EXPLORER_CLASSIC",
            "/assets/3d/resident.glb",
            1L,
            1L,
            "maple-street",
            19.9,
            0.0,
            0.0,
            0.0,
            32,
            System.currentTimeMillis());

    // Huge input vector is normalized to unit length * sprintSpeed and clamped to maxX=20
    state.enqueueInput(new PlayerInputCommand(1, 999.0, 0.0, true, true, 0.5, 100L));
    assertTrue(processor.step(state, scene, 0.05));
    assertEquals(20.0, state.getPositionX(), 1e-6);
    assertTrue(state.getPositionY() > 0.0);
    assertFalse(state.isGrounded());
    assertEquals(MovementState.JUMPING, state.getMovementState());
    assertEquals(1L, state.getLastProcessedInputSequence());
  }

  @Test
  void authoritativeMovementStopsAtInteriorCollider() {
    var state =
        new PlayerRuntimeState(
            1L,
            1L,
            "Alice",
            "EXPLORER_CLASSIC",
            "/assets/3d/resident.glb",
            1L,
            1L,
            "cafe",
            -1.4,
            0,
            0,
            0,
            32,
            System.currentTimeMillis());
    state.enqueueInput(new PlayerInputCommand(1, 1, 0, false, false, 0, 0));
    var wall = new InteriorCollider(1, 0, 0, 0, 1, 0, 1, 1, 1, 1);
    processor.step(state, scene, 0.1, List.of(wall));
    assertEquals(-1.4, state.getPositionX(), 1e-6);
    assertEquals(0, state.getPositionZ(), 1e-6);
  }

  @Test
  void wsTicketIsSingleUseAndRejectsUnauthorizedHandshake() {
    WsTicketService ticketService = new WsTicketService(props);
    WorldHandshakeInterceptor interceptor = new WorldHandshakeInterceptor(ticketService);

    String ticket =
        ticketService.issueTicket(
            1L,
            10L,
            "Alice",
            "EXPLORER_CLASSIC",
            "/assets/3d/resident.glb",
            1L,
            1L,
            "maple-street",
            0,
            0,
            0,
            0);

    ServerHttpRequest req = mock(ServerHttpRequest.class);
    ServerHttpResponse res = mock(ServerHttpResponse.class);
    WebSocketHandler handler = mock(WebSocketHandler.class);

    // Missing ticket -> rejected 401
    when(req.getURI()).thenReturn(URI.create("ws://localhost:8080/ws/world"));
    assertFalse(interceptor.beforeHandshake(req, res, handler, new HashMap<>()));
    verify(res).setStatusCode(HttpStatus.UNAUTHORIZED);

    // Valid ticket -> accepted once
    when(req.getURI()).thenReturn(URI.create("ws://localhost:8080/ws/world?ticket=" + ticket));
    Map<String, Object> attrs = new HashMap<>();
    assertTrue(interceptor.beforeHandshake(req, res, handler, attrs));
    assertTrue(attrs.containsKey(WorldHandshakeInterceptor.ATTR_TICKET_PAYLOAD));

    // Replay same ticket -> rejected
    assertFalse(interceptor.beforeHandshake(req, res, handler, new HashMap<>()));
  }

  @Test
  void duplicatePlayerSessionSupersedesPreviousSession() throws Exception {
    PlayerSessionManager manager = new PlayerSessionManager(JsonMapper.builder().build(), props);
    WebSocketSession first = mock(WebSocketSession.class);
    WebSocketSession second = mock(WebSocketSession.class);
    when(first.getId()).thenReturn("s1");
    when(first.isOpen()).thenReturn(true);
    when(second.getId()).thenReturn("s2");
    when(second.isOpen()).thenReturn(true);

    assertTrue(manager.register(42L, first).isEmpty());
    var replaced = manager.register(42L, second);
    assertTrue(replaced.isPresent());
    verify(first).close(new CloseStatus(4001, "Superseded by newer session"));
    assertEquals("s2", manager.getSession(42L).orElseThrow().getId());
  }
}
