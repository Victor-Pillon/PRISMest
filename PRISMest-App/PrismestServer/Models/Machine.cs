using System.ComponentModel.DataAnnotations;

namespace PrismestServer.Models;

public class Machine
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(100)]
    public string? Model { get; set; }

    [MaxLength(100)]
    public string? Manufacturer { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    // Foreign key
    public int ProductionLineId { get; set; }

    // Navigation properties
    public ProductionLine ProductionLine { get; set; } = null!;
    public ICollection<Sensor> Sensors { get; set; } = [];
}
