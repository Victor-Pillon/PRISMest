using System.ComponentModel.DataAnnotations;

namespace PrismestServer.DTOs;

public record MachineDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? Model { get; init; }
    public string? Manufacturer { get; init; }
    public bool IsActive { get; init; }
    public int ProductionLineId { get; init; }
    public string ProductionLineName { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public int SensorCount { get; init; }
}

public record MachineDetailsDto
{
    public int Id { get; init; }
    public string Name { get; init; } = string.Empty;
    public string? Description { get; init; }
    public string? Model { get; init; }
    public string? Manufacturer { get; init; }
    public bool IsActive { get; init; }
    public int ProductionLineId { get; init; }
    public string ProductionLineName { get; init; } = string.Empty;
    public DateTime CreatedAt { get; init; }
    public DateTime? UpdatedAt { get; init; }
    public List<SensorDto> Sensors { get; init; } = [];
}

public record CreateMachineRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(100, ErrorMessage = "Modelo deve ter no máximo 100 caracteres")]
    public string? Model { get; init; }

    [StringLength(100, ErrorMessage = "Fabricante deve ter no máximo 100 caracteres")]
    public string? Manufacturer { get; init; }

    [Required(ErrorMessage = "Linha de produção é obrigatória")]
    public int ProductionLineId { get; init; }

    public bool IsActive { get; init; } = true;
}

public record UpdateMachineRequest
{
    [Required(ErrorMessage = "Nome é obrigatório")]
    [StringLength(100, MinimumLength = 3, ErrorMessage = "Nome deve ter entre 3 e 100 caracteres")]
    public string Name { get; init; } = string.Empty;

    [StringLength(500, ErrorMessage = "Descrição deve ter no máximo 500 caracteres")]
    public string? Description { get; init; }

    [StringLength(100, ErrorMessage = "Modelo deve ter no máximo 100 caracteres")]
    public string? Model { get; init; }

    [StringLength(100, ErrorMessage = "Fabricante deve ter no máximo 100 caracteres")]
    public string? Manufacturer { get; init; }

    [Required(ErrorMessage = "Linha de produção é obrigatória")]
    public int ProductionLineId { get; init; }

    public bool IsActive { get; init; } = true;
}
