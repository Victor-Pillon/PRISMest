namespace PrismestServer.DTOs;

public record SensorRealtimeUpdateDto(
    int SensorId,
    string SensorName,
    double Value,
    string? Unit,
    DateTime Timestamp,
    bool IsAlert,
    int MachineId,
    int? ProductionLineId
);
