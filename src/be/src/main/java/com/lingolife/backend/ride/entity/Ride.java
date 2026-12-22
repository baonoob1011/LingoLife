package com.lingolife.backend.ride.entity;

import java.util.ArrayList;
import java.util.List;

public class Ride {
  public String phase = "IDLE",
      target = "",
      pending = "",
      reply = "",
      translation = "",
      action = "",
      source = "rules",
      payment = "";
  public int fare, earned;
  public double meters;
  public long start;
  public List<String> goals = new ArrayList<>(),
      words = new ArrayList<>(),
      examples = new ArrayList<>(),
      tips = new ArrayList<>();

  public void goal(String goal) {
    if (!goals.contains(goal)) {
      goals.add(goal);
    }
  }

  public void say(String command, String line, String vi) {
    action = command;
    reply = line;
    translation = vi;
  }
}
