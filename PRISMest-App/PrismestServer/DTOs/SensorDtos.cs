using System.ComponentModel.DataAnnotations;

namespace PrismestServer.DTOs;

public record SensorDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Type { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? Unit { get; init; }
    public double? MinValue { get; init; }
    public double? MaxValue { get; init; }
    public bool IsActive { get; init; }
    public int MachineId { get; init; }
    public string MachineName { get; init; } = string.Empty;
    public int? ProductionLineId { get; init; }
    public string? ProductionLineName { get; init; }
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public double? LastValue { get; init; }
    public DateTime? LastReadingAt { get; init; }
}

public record SensorDetailsDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string Type { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? Unit { get; init; }
    public double? MinValue { get; init; }
    public double? MaxValue { get; init; }
    public bool IsActive { get; init; }
    public int MachineId { get; init; }
    public string MachineName { get; init; } = string.Empty;
    public string ProductionLineName { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public double? LastValue { get; init; }
    public DateTime? LastReadingAt { get; init; }
}

public record CreateSensorRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Tipo é obrigatório")]
    [StringLength(50, ErrorMessage = "Tipo deve ter no máximo 50 caracteres")]
    public string Type { get; init; } = string.Empty;

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(20, ErrorMessage = "Unidade deve ter no máximo 20 caracteres")]
    public string? Unit { get; init; }

    public double? MinValue { get; init; }

    public double? MaxValue { get; init; }

    [Required(ErrorMessage = "Máquina é obrigatória")]
    public int MachineId { get; init; }

    public bool IsActive { get; init; } = true;
}

public record UpdateSensorRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [Required(ErrorMessage = "Tipo é obrigatório")]
    [StringLength(50, ErrorMessage = "Tipo deve ter no máximo 50 caracteres")]
    public string Type { get; init; } = string.Empty;

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(20, ErrorMessage = "Unidade deve ter no máximo 20 caracteres")]
    public string? Unit { get; init; }

    public double? MinValue { get; init; }

    public double? MaxValue { get; init; }

    [Required(ErrorMessage = "Máquina é obrigatória")]
    public int MachineId { get; init; }

    public bool IsActive { get; init; } = true;
}

public record SensorReadingRequest
{
    [Required(ErrorMessage = "Valor é obrigatório")]
    public double Value { get; init; }
}
