using System.ComponentModel.DataAnnotations;

namespace PrismestServer.Models;

public class SystemEvent
{
    public long Id { get; set; }

    public DateTime Timestamp { get; set; } = DateTime.UtcNow;

    [Required]
    [MaxLength(50)]
    public string Type { get; set; } = string.Empty; // Alerta, Falha, Manutenção, etc.

    [Required]
    [MaxLength(50)]
    public string Severity { get; set; } = string.Empty; // Crítico, Alto, Médio, Baixo, Info

    [Required]
    [MaxLength(50)]
    public string Source { get; set; } = string.Empty; // sensor, maquina, linha, sistema

    [MaxLength(100)]
    public string? SourceId { get; set; }

    [MaxLength(200)]
    public string? SourceName { get; set; }

    [Required]
    [MaxLength(200)]
    public string Title { get; set; } = string.Empty;

    [MaxLength(1000)]
    public string? Description { get; set; }

    [MaxLength(100)]
    public string? User { get; set; }

    public bool Resolved { get; set; }

    public DateTime? ResolvedAt { get; set; }

    [MaxLength(100)]
    public string? ResolvedBy { get; set; }

    [MaxLength(1000)]
    public string? Notes { get; set; }
}
