namespace PrismestServer.DTOs;

// Sensor History DTOs
public record SensorHistoryDto(
    long Id,
    int SensorId,
    string SensorName,
    string SensorType,
    string MachineName,
    string ProductionLineName,
    double Value,
    string? Unit,
    DateTime Timestamp,
    bool IsAlert,
    double? MinValue,
    double? MaxValue
);

public record CreateSensorHistoryDto(
    int SensorId,
    double Value,
    DateTime? Timestamp = null
);

// System Event DTOs
public record SystemEventDto(
    long Id,
    DateTime Timestamp,
    string Type,
    string Severity,
    string Source,
    string? SourceId,
    string? SourceName,
    string Title,
    string? Description,
    string? User,
    bool Resolved,
    DateTime? ResolvedAt,
    string? ResolvedBy,
    string? Notes
);

public record CreateSystemEventDto(
    string Type,
    string Severity,
    string Source,
    string? SourceId,
    string? SourceName,
    string Title,
    string? Description,
    string? User
);

public record ResolveEventDto(
    string ResolvedBy,
    string? Notes
);

// History Filters
public record HistoryFiltersDto(
    DateTime? StartDate,
    DateTime? EndDate,
    int? SensorId,
    int? MachineId,
    int? ProductionLineId,
    string? EventType,
    string? Severity,
    bool? AlertsOnly,
    bool? UnresolvedOnly,
    int Page = 1,
    int PageSize = 100
);
