using System.ComponentModel.DataAnnotations;

namespace PrismestServer.Models;

public class Sensor
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(50)]
    public string Type { get; set; } = string.Empty;

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(20)]
    public string? Unit { get; set; }

    public double? MinValue { get; set; }

    public double? MaxValue { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public double? LastValue { get; set; }

    public DateTime? LastReadingAt { get; set; }

    // Foreign key
    public int MachineId { get; set; }

    // Navigation property
    public Machine Machine { get; set; } = null!;

    // Foreign key - associated device (optional)
    public int? DeviceId { get; set; }

    // Navigation property
    public Device? Device { get; set; }
}
