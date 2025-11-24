using System.ComponentModel.DataAnnotations;

namespace PrismestServer.Models;

public class SensorHistory
{
    public long Id { get; set; }

    public int SensorId { get; set; }

    public double Value { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    public bool IsAlert { get; set; }

    // Navigation property
    public Sensor Sensor { get; set; } = null!;
}
