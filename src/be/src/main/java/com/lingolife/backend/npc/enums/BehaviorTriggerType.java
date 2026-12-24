package com.lingolife.backend.npc.enums;

/** Stable event triggers that activate a configured {@code NpcBehavior}. */
public enum BehaviorTriggerType {
  PLAYER_ENTER_RADIUS,
  PLAYER_INTERACT,
  SCHEDULE_START,
  IDLE_TIMEOUT,
  ORDER_RECEIVED,
  QUEUE_WAIT
}
