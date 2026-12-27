package com.lingolife.backend.admin.dto.response;

public record AdminDashboardResponse(
    long totalUsers,
    long activeUsers,
    long suspendedUsers,
    long adminUsers,
    long totalBuildings,
    long totalAvatars) {}
