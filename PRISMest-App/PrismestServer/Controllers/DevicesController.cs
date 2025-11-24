using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrismestServer.Data;
using PrismestServer.Data.Repositories;
using PrismestServer.DTOs;
using PrismestServer.Models;
using PrismestServer.Services;

namespace PrismestServer.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DevicesController : ControllerBase
{
    private readonly IDeviceRepository _repository;
    private readonly PrismestDbContext _context;
    private readonly ILogger<DevicesController> _logger;
    private readonly IDeviceTokenService _tokenService;

    public DevicesController(
        IDeviceRepository repository, 
        PrismestDbContext context, 
        ILogger<DevicesController> logger,
        IDeviceTokenService tokenService)
    {
        _repository = repository;
        _context = context;
        _logger = logger;
        _tokenService = tokenService;
    }

    /// <summary>
    /// Get all devices
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<DeviceDto>>> GetAll([FromQuery] string? status = null, [FromQuery] int? sensorId = null)
    {
        IEnumerable<Device> devices;

        if (!string.IsNullOrEmpty(status))
        {
            devices = await _repository.GetByStatusAsync(status);
        }
        else if (sensorId.HasValue)
        {
            devices = await _repository.GetBySensorIdAsync(sensorId.Value);
        }
        else
        {
            devices = await _repository.GetAllAsync();
        }

        var deviceDtos = devices.Select(d => new DeviceDto
        {
            Id = d.Id,
            Name = d.Name,
            DeviceId = d.DeviceId,
            Type = d.Type,
            Description = d.Description,
            Manufacturer = d.Manufacturer,
            Model = d.Model,
            SerialNumber = d.SerialNumber,
            FirmwareVersion = d.FirmwareVersion,
            Status = d.Status,
            IsActive = d.IsActive,
            SensorIds = d.Sensors.Select(s => s.Id).ToList(),
            SensorNames = d.Sensors.Select(s => s.Name).ToList(),
            CreatedAt = d.CreatedAt,
            UpdatedAt = d.UpdatedAt,
            LastConnectionAt = d.LastConnectionAt,
            LastDataReceivedAt = d.LastDataReceivedAt
        });

        return Ok(deviceDtos);
    }

    /// <summary>
    /// Get device by ID with details
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<DeviceDetailsDto>> GetById(int id)
    {
        var device = await _repository.GetByIdAsync(id);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        var dto = new DeviceDetailsDto
        {
            Id = device.Id,
            Name = device.Name,
            DeviceId = device.DeviceId,
            Type = device.Type,
            Description = device.Description,
            Manufacturer = device.Manufacturer,
            Model = device.Model,
            SerialNumber = device.SerialNumber,
            FirmwareVersion = device.FirmwareVersion,
            Status = device.Status,
            IsActive = device.IsActive,
            Sensors = device.Sensors.Select(s => new DeviceSensorInfo
            {
                Id = s.Id,
                Name = s.Name,
                MachineName = s.Machine?.Name,
                ProductionLineName = s.Machine?.ProductionLine?.Name
            }).ToList(),
            AuthToken = device.AuthToken,
            TokenCreatedAt = device.TokenCreatedAt,
            CreatedAt = device.CreatedAt,
            UpdatedAt = device.UpdatedAt,
            LastConnectionAt = device.LastConnectionAt,
            LastDataReceivedAt = device.LastDataReceivedAt
        };

        return Ok(dto);
    }

    /// <summary>
    /// Get device by Device ID
    /// </summary>
    [HttpGet("by-device-id/{deviceId}")]
    public async Task<ActionResult<DeviceDetailsDto>> GetByDeviceId(string deviceId)
    {
        var device = await _repository.GetByDeviceIdAsync(deviceId);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        var dto = new DeviceDetailsDto
        {
            Id = device.Id,
            Name = device.Name,
            DeviceId = device.DeviceId,
            Type = device.Type,
            Description = device.Description,
            Manufacturer = device.Manufacturer,
            Model = device.Model,
            SerialNumber = device.SerialNumber,
            FirmwareVersion = device.FirmwareVersion,
            Status = device.Status,
            IsActive = device.IsActive,
            Sensors = device.Sensors.Select(s => new DeviceSensorInfo
            {
                Id = s.Id,
                Name = s.Name,
                MachineName = s.Machine?.Name,
                ProductionLineName = s.Machine?.ProductionLine?.Name
            }).ToList(),
            AuthToken = device.AuthToken,
            TokenCreatedAt = device.TokenCreatedAt,
            CreatedAt = device.CreatedAt,
            UpdatedAt = device.UpdatedAt,
            LastConnectionAt = device.LastConnectionAt,
            LastDataReceivedAt = device.LastDataReceivedAt
        };

        return Ok(dto);
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<DeviceCreatedDto>> Create([FromBody] CreateDeviceRequest request)
    {
        _logger.LogInformation("Creating device with {SensorCount} sensors", request.SensorIds?.Count ?? 0);
        
        // Check if device ID already exists
        if (await _repository.DeviceIdExistsAsync(request.DeviceId))
        {
            return BadRequest(new { message = "Já existe um dispositivo com esse ID." });
        }

        // Validate sensors if provided
        if (request.SensorIds != null && request.SensorIds.Any())
        {
            foreach (var sensorId in request.SensorIds)
            {
                var sensor = await _context.Sensors.FindAsync(sensorId);
                if (sensor == null)
                {
                    _logger.LogWarning("Sensor with ID {SensorId} not found", sensorId);
                    return BadRequest(new { message = $"Sensor com ID {sensorId} não encontrado." });
                }
            }
        }

        // Generate secure authentication token
        var authToken = _tokenService.GenerateToken();

        var newDevice = new Device
        {
            Name = request.Name,
            DeviceId = request.DeviceId,
            Type = request.Type,
            Description = request.Description,
            Manufacturer = request.Manufacturer,
            Model = request.Model,
            SerialNumber = request.SerialNumber,
            FirmwareVersion = request.FirmwareVersion,
            IsActive = request.IsActive,
            Status = "Offline",
            AuthToken = authToken,
            TokenCreatedAt = DateTime.UtcNow,
            CreatedAt = DateTime.UtcNow
        };

        var createdDevice = await _repository.CreateAsync(newDevice);

        // Associate sensors if provided
        if (request.SensorIds != null && request.SensorIds.Any())
        {
            var sensors = await _context.Sensors
                .Where(s => request.SensorIds.Contains(s.Id))
                .ToListAsync();
            
            foreach (var sensor in sensors)
            {
                sensor.DeviceId = createdDevice.Id;
            }
            
            await _context.SaveChangesAsync();
        }

        _logger.LogInformation("Device created with ID {DeviceId}, token generated", createdDevice.Id);

        var dto = new DeviceCreatedDto
        {
            Id = createdDevice.Id,
            Name = createdDevice.Name,
            DeviceId = createdDevice.DeviceId,
            AuthToken = createdDevice.AuthToken,
            Message = "Dispositivo criado com sucesso. Guarde o token de autenticação em local seguro - ele não será exibido novamente."
        };

        return CreatedAtAction(nameof(GetById), new { id = createdDevice.Id }, dto);
    }

    /// <summary>
    /// Update device
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<DeviceDto>> Update(int id, [FromBody] UpdateDeviceRequest request)
    {
        var device = await _repository.GetByIdAsync(id);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        // Validate sensors if provided
        if (request.SensorIds != null && request.SensorIds.Any())
        {
            foreach (var sensorId in request.SensorIds)
            {
                var sensor = await _context.Sensors.FindAsync(sensorId);
                if (sensor == null)
                {
                    _logger.LogWarning("Sensor with ID {SensorId} not found", sensorId);
                    return BadRequest(new { message = $"Sensor com ID {sensorId} não encontrado." });
                }
            }
        }

        device.Name = request.Name;
        device.Type = request.Type;
        device.Description = request.Description;
        device.Manufacturer = request.Manufacturer;
        device.Model = request.Model;
        device.SerialNumber = request.SerialNumber;
        device.FirmwareVersion = request.FirmwareVersion;
        device.IsActive = request.IsActive;

        // Update sensor associations
        // First, clear existing associations
        var existingSensors = await _context.Sensors
            .Where(s => s.DeviceId == device.Id)
            .ToListAsync();
        
        foreach (var sensor in existingSensors)
        {
            sensor.DeviceId = null;
        }

        // Then, add new associations
        if (request.SensorIds != null && request.SensorIds.Any())
        {
            var newSensors = await _context.Sensors
                .Where(s => request.SensorIds.Contains(s.Id))
                .ToListAsync();
            
            foreach (var sensor in newSensors)
            {
                sensor.DeviceId = device.Id;
            }
        }

        await _context.SaveChangesAsync();
        var updatedDevice = await _repository.UpdateAsync(device);

        var dto = new DeviceDto
        {
            Id = updatedDevice.Id,
            Name = updatedDevice.Name,
            DeviceId = updatedDevice.DeviceId,
            Type = updatedDevice.Type,
            Description = updatedDevice.Description,
            Manufacturer = updatedDevice.Manufacturer,
            Model = updatedDevice.Model,
            SerialNumber = updatedDevice.SerialNumber,
            FirmwareVersion = updatedDevice.FirmwareVersion,
            Status = updatedDevice.Status,
            IsActive = updatedDevice.IsActive,
            SensorIds = updatedDevice.Sensors.Select(s => s.Id).ToList(),
            SensorNames = updatedDevice.Sensors.Select(s => s.Name).ToList(),
            CreatedAt = updatedDevice.CreatedAt,
            UpdatedAt = updatedDevice.UpdatedAt,
            LastConnectionAt = updatedDevice.LastConnectionAt,
            LastDataReceivedAt = updatedDevice.LastDataReceivedAt
        };

        return Ok(dto);
    }

    /// <summary>
    /// Update device status
    /// </summary>
    [HttpPatch("{id}/status")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult> UpdateStatus(int id, [FromBody] UpdateDeviceStatusRequest request)
    {
        var validStatuses = new[] { "Online", "Offline", "Error", "Maintenance" };
        if (!validStatuses.Contains(request.Status))
        {
            return BadRequest(new { message = "Status inválido. Use: Online, Offline, Error ou Maintenance." });
        }

        var success = await _repository.UpdateStatusAsync(id, request.Status);
        if (!success)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        _logger.LogInformation("Device {DeviceId} status updated to {Status}", id, request.Status);
        return Ok(new { message = "Status atualizado com sucesso.", status = request.Status });
    }

    /// <summary>
    /// Associate device with sensor
    /// </summary>
    [HttpPost("{id}/associate-sensor")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult> AssociateSensor(int id, [FromBody] AssociateSensorRequest request)
    {
        var device = await _repository.GetByIdAsync(id);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        // Validate sensor exists
        var sensor = await _context.Sensors.FindAsync(request.SensorId);
        if (sensor == null)
        {
            return BadRequest(new { message = "Sensor não encontrado." });
        }
        
        sensor.DeviceId = device.Id;
        await _context.SaveChangesAsync();

        return Ok(new { message = "Sensor associado com sucesso.", sensorId = request.SensorId });
    }

    /// <summary>
    /// Disassociate device from sensor
    /// </summary>
    [HttpDelete("{id}/disassociate-sensor/{sensorId}")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult> DisassociateSensor(int id, int sensorId)
    {
        var device = await _repository.GetByIdAsync(id);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        var sensor = await _context.Sensors.FindAsync(sensorId);
        if (sensor == null || sensor.DeviceId != device.Id)
        {
            return BadRequest(new { message = "Sensor não está associado a este dispositivo." });
        }

        sensor.DeviceId = null;
        await _context.SaveChangesAsync();

        return Ok(new { message = "Sensor desassociado com sucesso." });
    }

    /// <summary>
    /// Update device connection time
    /// </summary>
    [HttpPost("{id}/heartbeat")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult> Heartbeat(int id)
    {
        var success = await _repository.UpdateConnectionTimeAsync(id);
        if (!success)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        _logger.LogDebug("Heartbeat received from device {DeviceId}", id);
        return Ok(new { message = "Heartbeat registrado.", timestamp = DateTime.UtcNow });
    }

    /// <summary>
    /// Delete device
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult> Delete(int id)
    {
        var success = await _repository.DeleteAsync(id);
        if (!success)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        _logger.LogInformation("Device {DeviceId} deleted", id);
        return NoContent();
    }

    /// <summary>
    /// Regenerate device authentication token
    /// </summary>
    [HttpPost("{id}/refresh-token")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<RefreshTokenResponse>> RefreshToken(int id)
    {
        var device = await _repository.GetByIdAsync(id);
        if (device == null)
        {
            return NotFound(new { message = "Dispositivo não encontrado." });
        }

        // Generate new token
        var newToken = _tokenService.GenerateToken();
        device.AuthToken = newToken;
        device.TokenCreatedAt = DateTime.UtcNow;

        await _repository.UpdateAsync(device);

        _logger.LogInformation("Device {DeviceId} token refreshed", id);

        return Ok(new RefreshTokenResponse
        {
            AuthToken = newToken,
            TokenCreatedAt = device.TokenCreatedAt,
            Message = "Token regenerado com sucesso. Atualize a configuração do dispositivo com o novo token."
        });
    }
}
