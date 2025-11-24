using System.ComponentModel.DataAnnotations;

namespace PrismestServer.Models;

public class Device
{
    public int Id { get; set; }

    [Required]
    [MaxLength(100)]
    public string Name { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string DeviceId { get; set; } = string.Empty;

    [MaxLength(50)]
    public string? Type { get; set; }

    [MaxLength(500)]
    public string? Description { get; set; }

    [MaxLength(100)]
    public string? Manufacturer { get; set; }

    [MaxLength(100)]
    public string? Model { get; set; }

    [MaxLength(50)]
    public string? SerialNumber { get; set; }

    [MaxLength(100)]
    public string? FirmwareVersion { get; set; }

    [MaxLength(20)]
    public string Status { get; set; } = "Offline"; // Online, Offline, Error, Maintenance

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public DateTime? UpdatedAt { get; set; }

    public DateTime? LastConnectionAt { get; set; }

    public DateTime? LastDataReceivedAt { get; set; }

    [Required]
    [MaxLength(256)]
    public string AuthToken { get; set; } = string.Empty;

    public DateTime TokenCreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation property - multiple sensors can be associated with this device
    public ICollection<Sensor> Sensors { get; set; } = new List<Sensor>();
}
