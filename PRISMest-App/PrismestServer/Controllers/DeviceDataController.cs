using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.EntityFrameworkCore;
using PrismestServer.Data;
using PrismestServer.DTOs;
using PrismestServer.Filters;
using PrismestServer.Hubs;

namespace PrismestServer.Controllers;

/// <summary>
/// Controller for device-authenticated operations (heartbeat, sensor data reporting)
/// Uses device token authentication instead of user JWT
/// </summary>
[ApiController]
[Route("api/device-data")]
[DeviceTokenAuth]
public class DeviceDataController : ControllerBase
{
    private readonly PrismestDbContext _context;
    private readonly ILogger<DeviceDataController> _logger;
    private readonly IHubContext<SensorDataHub> _hubContext;

    public DeviceDataController(
        PrismestDbContext context, 
        ILogger<DeviceDataController> logger,
        IHubContext<SensorDataHub> hubContext)
    {
        _context = context;
        _logger = logger;
        _hubContext = hubContext;
    }

    /// <summary>
    /// Device heartbeat - updates connection timestamp and status
    /// Requires X-Device-Token header
    /// </summary>
    [HttpPost("heartbeat")]
    public async Task<ActionResult> Heartbeat()
    {
        var deviceId = (int)HttpContext.Items["DeviceId"]!;

        var device = await _context.Devices.FindAsync(deviceId);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        device.LastConnectionAt = DateTime.UtcNow;
        device.Status = "Online";
        device.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        _logger.LogDebug("Heartbeat received from device {DeviceId} ({DeviceName})", deviceId, device.Name);

        return Ok(new 
        { 
            message = "Heartbeat registrado.", 
            timestamp = device.LastConnectionAt,
            status = device.Status
        });
    }

    /// <summary>
    /// Report sensor reading from device
    /// Requires X-Device-Token header
    /// </summary>
    [HttpPost("sensor-reading")]
    public async Task<ActionResult> ReportSensorReading([FromBody] DeviceSensorReadingRequest request)
    {
        var deviceId = (int)HttpContext.Items["DeviceId"]!;

        var device = await _context.Devices
            .Include(d => d.Sensors)
            .FirstOrDefaultAsync(d => d.Id == deviceId);

        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        if (!device.IsActive)
        {
            return BadRequest(new { message = "Dispositivo está inativo." });
        }

        // Find the specified sensor
        var sensor = device.Sensors.FirstOrDefault(s => s.Id == request.SensorId);
        if (sensor == null)
        {
            return BadRequest(new { message = $"Sensor com ID {request.SensorId} não está associado a este dispositivo." });
        }

        if (!sensor.IsActive)
        {
            return BadRequest(new { message = "Sensor está inativo." });
        }

        // Validate value range
        if (sensor.MinValue.HasValue && request.Value < sensor.MinValue.Value)
        {
            _logger.LogWarning("Device {DeviceId} sensor {SensorId} reading {Value} is below minimum {MinValue}", 
                deviceId, request.SensorId, request.Value, sensor.MinValue.Value);
        }

        if (sensor.MaxValue.HasValue && request.Value > sensor.MaxValue.Value)
        {
            _logger.LogWarning("Device {DeviceId} sensor {SensorId} reading {Value} is above maximum {MaxValue}", 
                deviceId, request.SensorId, request.Value, sensor.MaxValue.Value);
        }

        // Check if value is in alert range
        bool isAlert = false;
        if (sensor.MinValue.HasValue && request.Value < sensor.MinValue.Value)
            isAlert = true;
        if (sensor.MaxValue.HasValue && request.Value > sensor.MaxValue.Value)
            isAlert = true;

        // Use a single timestamp for consistency across history, sensor, and SignalR
        var timestamp = DateTime.UtcNow;

        // Create history entry
        var history = new Models.SensorHistory
        {
            SensorId = sensor.Id,
            Value = request.Value,
            Timestamp = timestamp,
            IsAlert = isAlert
        };
        _context.SensorHistory.Add(history);

        // Update sensor with latest reading (use same timestamp)
        sensor.LastValue = request.Value;
        sensor.LastReadingAt = timestamp;
        sensor.UpdatedAt = timestamp;

        // Update device timestamps
        device.LastDataReceivedAt = timestamp;
        device.LastConnectionAt = timestamp;
        device.Status = "Online";
        device.UpdatedAt = timestamp;

        await _context.SaveChangesAsync();

        // Create system event if alert
        if (isAlert)
        {
            var machine = await _context.Machines
                .Include(m => m.ProductionLine)
                .FirstOrDefaultAsync(m => m.Id == sensor.MachineId);

            var eventEntity = new Models.SystemEvent
            {
                Type = "Alerta",
                Severity = "Alto",
                Source = "sensor",
                SourceId = sensor.Id.ToString(),
                SourceName = sensor.Name,
                Title = $"Valor fora do limite no sensor {sensor.Name}",
                Description = $"Valor registrado: {request.Value:F2}{sensor.Unit}. Limites: {sensor.MinValue:F2} - {sensor.MaxValue:F2}. Máquina: {machine?.Name}, Linha: {machine?.ProductionLine?.Name}",
                Timestamp = timestamp,
                Resolved = false
            };
            _context.SystemEvents.Add(eventEntity);
            await _context.SaveChangesAsync();

            _logger.LogWarning("Alert created for sensor {SensorId} ({SensorName}): value {Value} out of range", 
                sensor.Id, sensor.Name, request.Value);
        }

        // Get production line ID for the machine
        var sensorMachine = await _context.Machines
            .Where(m => m.Id == sensor.MachineId)
            .Select(m => new { m.ProductionLineId })
            .FirstOrDefaultAsync();

        // Broadcast sensor update via SignalR with the SAME timestamp used for database
        var sensorUpdate = new SensorRealtimeUpdateDto(
            sensor.Id,
            sensor.Name,
            request.Value,
            sensor.Unit,
            timestamp,
            isAlert,
            sensor.MachineId,
            sensorMachine?.ProductionLineId
        );

        // Send to all clients
        await _hubContext.Clients.All.SendAsync("SensorDataUpdate", sensorUpdate);

        // Send to specific sensor group
        await _hubContext.Clients.Group($"Sensor_{sensor.Id}")
            .SendAsync("SensorDataUpdate", sensorUpdate);

        // Send to machine group
        await _hubContext.Clients.Group($"Machine_{sensor.MachineId}")
            .SendAsync("SensorDataUpdate", sensorUpdate);
            
        // Send to production line group if applicable
        if (sensorMachine?.ProductionLineId != null)
        {
            await _hubContext.Clients.Group($"ProductionLine_{sensorMachine.ProductionLineId}")
                .SendAsync("SensorDataUpdate", sensorUpdate);
        }

        _logger.LogInformation("Sensor reading broadcasted via SignalR - Device {DeviceId}, Sensor {SensorId}: {Value} {Unit} at {Timestamp:yyyy-MM-dd HH:mm:ss.fff} UTC", 
            deviceId, request.SensorId, request.Value, sensor.Unit ?? "", timestamp);

        return Ok(new 
        { 
            message = "Leitura registrada com sucesso.", 
            sensorId = sensor.Id,
            sensorName = sensor.Name,
            value = request.Value, 
            timestamp = sensor.LastReadingAt,
            unit = sensor.Unit
        });
    }

    /// <summary>
    /// Update device status
    /// Requires X-Device-Token header
    /// </summary>
    [HttpPost("status")]
    public async Task<ActionResult> UpdateStatus([FromBody] DeviceStatusUpdateRequest request)
    {
        var deviceId = (int)HttpContext.Items["DeviceId"]!;

        var device = await _context.Devices.FindAsync(deviceId);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        var validStatuses = new[] { "Online", "Offline", "Error", "Maintenance" };
        if (!validStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = "Status inválido. Use: Online, Offline, Error ou Maintenance." });
        }

        device.Status = request.Status;
        device.LastConnectionAt = DateTime.UtcNow;
        device.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        _logger.LogInformation("Device {DeviceId} status updated to {Status}", deviceId, request.Status);

        return Ok(new 
        { 
            message = "Status atualizado com sucesso.", 
            status = device.Status,
            timestamp = device.LastConnectionAt
        });
    }

    /// <summary>
    /// Get device information (for device self-inquiry)
    /// Requires X-Device-Token header
    /// </summary>
    [HttpGet("info")]
    public async Task<ActionResult> GetDeviceInfo()
    {
        var deviceId = (int)HttpContext.Items["DeviceId"]!;

        var device = await _context.Devices
            .Include(d => d.Sensors)
                .ThenInclude(s => s.Machine)
            .FirstOrDefaultAsync(d => d.Id == deviceId);

        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        return Ok(new
        {
            id = device.Id,
            deviceId = device.DeviceId,
            name = device.Name,
            type = device.Type,
            status = device.Status,
            isActive = device.IsActive,
            sensors = device.Sensors.Select(s => new
            {
                id = s.Id,
                name = s.Name,
                machineName = s.Machine?.Name
            }).ToList(),
            lastConnectionAt = device.LastConnectionAt,
            lastDataReceivedAt = device.LastDataReceivedAt
        });
    }
}
