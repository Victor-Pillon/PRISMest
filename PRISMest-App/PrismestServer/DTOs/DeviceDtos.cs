using System.ComponentModel.DataAnnotations;

namespace PrismestServer.DTOs;

public record DeviceDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string DeviceId { get; init; } = string.Empty;
    public string? Type { get; init; }
    public string? Description { get; init; }
    public string? Manufacturer { get; init; }
    public string? Model { get; init; }
    public string? SerialNumber { get; init; }
    public string? FirmwareVersion { get; init; }
    public string Status { get; init; } = string.Empty;
    public bool IsActive { get; init; }
    public List<int> SensorIds { get; init; } = new();
    public List<string> SensorNames { get; init; } = new();
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public DateTime? LastConnectionAt { get; init; }
    public DateTime? LastDataReceivedAt { get; init; }
}

public record DeviceDetailsDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string DeviceId { get; init; } = string.Empty;
    public string? Type { get; init; }
    public string? Description { get; init; }
    public string? Manufacturer { get; init; }
    public string? Model { get; init; }
    public string? SerialNumber { get; init; }
    public string? FirmwareVersion { get; init; }
    public string Status { get; init; } = string.Empty;
    public bool IsActive { get; init; }
    public List<DeviceSensorInfo> Sensors { get; init; } = new();
    public string AuthToken { get; init; } = string.Empty;
    public DateTime TokenCreatedAt { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public DateTime? LastConnectionAt { get; init; }
    public DateTime? LastDataReceivedAt { get; init; }
}

public record DeviceSensorInfo
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string? MachineName { get; init; }
    public string? ProductionLineName { get; init; }
}

public record DeviceCreatedDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string DeviceId { get; init; } = string.Empty;
    public string AuthToken { get; init; } = string.Empty;
    public string Message { get; init; } = string.Empty;
}

public record CreateDeviceRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "ID do dispositivo é obrigatório")]
    [StringLength(100, ErrorMessage = "ID do dispositivo deve ter no máximo 100 caracteres")]
    public string DeviceId { get; init; } = string.Empty;

    [StringLength(50, ErrorMessage = "Tipo deve ter no máximo 50 caracteres")]
    public string? Type { get; init; }

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(100, ErrorMessage = "Fabricante deve ter no máximo 100 caracteres")]
    public string? Manufacturer { get; init; }

    [StringLength(100, ErrorMessage = "Modelo deve ter no máximo 100 caracteres")]
    public string? Model { get; init; }

    [StringLength(50, ErrorMessage = "Número de série deve ter no máximo 50 caracteres")]
    public string? SerialNumber { get; init; }

    [StringLength(100, ErrorMessage = "Versão do firmware deve ter no máximo 100 caracteres")]
    public string? FirmwareVersion { get; init; }

    public List<int>? SensorIds { get; init; }

    public bool IsActive { get; init; } = true;
}

public record UpdateDeviceRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [StringLength(50, ErrorMessage = "Tipo deve ter no máximo 50 caracteres")]
    public string? Type { get; init; }

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(100, ErrorMessage = "Fabricante deve ter no máximo 100 caracteres")]
    public string? Manufacturer { get; init; }

    [StringLength(100, ErrorMessage = "Modelo deve ter no máximo 100 caracteres")]
    public string? Model { get; init; }

    [StringLength(50, ErrorMessage = "Número de série deve ter no máximo 50 caracteres")]
    public string? SerialNumber { get; init; }

    [StringLength(100, ErrorMessage = "Versão do firmware deve ter no máximo 100 caracteres")]
    public string? FirmwareVersion { get; init; }

    public List<int>? SensorIds { get; init; }

    public bool IsActive { get; init; } = true;
}

public record UpdateDeviceStatusRequest
{
    [Required(ErrorMessage = "Status é obrigatório")]
    [StringLength(20, ErrorMessage = "Status deve ter no máximo 20 caracteres")]
    public string Status { get; init; } = string.Empty;
}

public record AssociateSensorRequest
{
    [Required(ErrorMessage = "ID do sensor é obrigatório")]
    public int SensorId { get; init; }
}

public record RefreshTokenResponse
{
    public string AuthToken { get; init; } = string.Empty;
    public DateTime TokenCreatedAt { get; init; }
    public string Message { get; init; } = string.Empty;
}

public record DeviceSensorReadingRequest
{
    [Required(ErrorMessage = "ID do sensor é obrigatório")]
    public int SensorId { get; init; }
    
    [Required(ErrorMessage = "Valor é obrigatório")]
    public double Value { get; init; }
}

public record DeviceStatusUpdateRequest
{
    [Required(ErrorMessage = "Status é obrigatório")]
    [StringLength(20, ErrorMessage = "Status deve ter no máximo 20 caracteres")]
    public string Status { get; init; } = string.Empty;
}
