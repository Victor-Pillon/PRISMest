using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PrismestServer.Data;
using PrismestServer.DTOs;
using PrismestServer.Models;

namespace PrismestServer.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class SensorsController : ControllerBase
{
    private readonly PrismestDbContext _context;
    private readonly ILogger<SensorsController> _logger;

    public SensorsController(PrismestDbContext context, ILogger<SensorsController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Get all sensors
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<SensorDto>>> GetAll([FromQuery] int? machineId = null)
    {
        var query = _context.Sensors
            .Include(s => s.Machine)
                .ThenInclude(m => m.ProductionLine)
            .AsQueryable();

        if (machineId.HasValue)
        {
            query = query.Where(s => s.MachineId == machineId.Value);
        }

        var sensors = await query
            .OrderBy(s => s.Machine.ProductionLine.Name)
            .ThenBy(s => s.Machine.Name)
            .ThenBy(s => s.Name)
            .Select(s => new SensorDto
            {
                Id = s.Id,
                Name = s.Name,
                Type = s.Type,
                Description = s.Description,
                Unit = s.Unit,
                MinValue = s.MinValue,
                MaxValue = s.MaxValue,
                IsActive = s.IsActive,
                MachineId = s.MachineId,
                MachineName = s.Machine.Name,
                ProductionLineId = s.Machine.ProductionLineId,
                ProductionLineName = s.Machine.ProductionLine.Name,
                CreatedAt = s.CreatedAt,
                UpdatedAt = s.UpdatedAt,
                LastValue = s.LastValue,
                LastReadingAt = s.LastReadingAt
            })
            .ToListAsync();

        return Ok(sensors);
    }

    /// <summary>
    /// Get sensor by ID with details
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<SensorDetailsDto>> GetById(int id)
    {
        var sensor = await _context.Sensors
            .Include(s => s.Machine)
                .ThenInclude(m => m.ProductionLine)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (sensor == null)
        {
            return NotFound(new { message = "Sensor não encontrado." });
        }

        var dto = new SensorDetailsDto
        {
            Id = sensor.Id,
            Name = sensor.Name,
            Type = sensor.Type,
            Description = sensor.Description,
            Unit = sensor.Unit,
            MinValue = sensor.MinValue,
            MaxValue = sensor.MaxValue,
            IsActive = sensor.IsActive,
            MachineId = sensor.MachineId,
            MachineName = sensor.Machine.Name,
            ProductionLineName = sensor.Machine.ProductionLine.Name,
            CreatedAt = sensor.CreatedAt,
            UpdatedAt = sensor.UpdatedAt,
            LastValue = sensor.LastValue,
            LastReadingAt = sensor.LastReadingAt
        };

        return Ok(dto);
    }

    /// <summary>
    /// Create a new sensor
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<SensorDto>> Create([FromBody] CreateSensorRequest request)
    {
        // Validate machine exists
        var machine = await _context.Machines.FindAsync(request.MachineId);
        if (machine == null)
        {
            return BadRequest(new { message = "Máquina não encontrada." });
        }

        // Check if name already exists in the same machine
        if (await _context.Sensors.AnyAsync(s => s.Name == request.Name && s.MachineId == request.MachineId))
        {
            return BadRequest(new { message = "Já existe um sensor com esse nome nesta máquina." });
        }

        // Validate min/max values
        if (request.MinValue.HasValue && request.MaxValue.HasValue && request.MinValue.Value >= request.MaxValue.Value)
        {
            return BadRequest(new { message = "O valor mínimo deve ser menor que o valor máximo." });
        }

        var sensor = new Sensor
        {
            Name = request.Name,
            Type = request.Type,
            Description = request.Description,
            Unit = request.Unit,
            MinValue = request.MinValue,
            MaxValue = request.MaxValue,
            MachineId = request.MachineId,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _context.Sensors.Add(sensor);
        await _context.SaveChangesAsync();

        var dto = new SensorDto
        {
            Id = sensor.Id,
            Name = sensor.Name,
            Type = sensor.Type,
            Description = sensor.Description,
            Unit = sensor.Unit,
            MinValue = sensor.MinValue,
            MaxValue = sensor.MaxValue,
            IsActive = sensor.IsActive,
            MachineId = sensor.MachineId,
            MachineName = machine.Name,
            ProductionLineId = machine.ProductionLineId,
            ProductionLineName = await _context.ProductionLines
                .Where(pl => pl.Id == machine.ProductionLineId)
                .Select(pl => pl.Name)
                .FirstOrDefaultAsync(),
            CreatedAt = sensor.CreatedAt,
            UpdatedAt = sensor.UpdatedAt,
            LastValue = sensor.LastValue,
            LastReadingAt = sensor.LastReadingAt
        };

        return CreatedAtAction(nameof(GetById), new { id = sensor.Id }, dto);
    }

    /// <summary>
    /// Update sensor
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<SensorDto>> Update(int id, [FromBody] UpdateSensorRequest request)
    {
        var sensor = await _context.Sensors
            .Include(s => s.Machine)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (sensor == null)
        {
            return NotFound(new { message = "Sensor não encontrado." });
        }

        // Validate machine exists
        var machine = await _context.Machines.FindAsync(request.MachineId);
        if (machine == null)
        {
            return BadRequest(new { message = "Máquina não encontrada." });
        }

        // Check if name already exists (excluding current sensor)
        if (await _context.Sensors.AnyAsync(s => s.Name == request.Name && s.MachineId == request.MachineId && s.Id != id))
        {
            return BadRequest(new { message = "Já existe um sensor com esse nome nesta máquina." });
        }

        // Validate min/max values
        if (request.MinValue.HasValue && request.MaxValue.HasValue && request.MinValue.Value >= request.MaxValue.Value)
        {
            return BadRequest(new { message = "O valor mínimo deve ser menor que o valor máximo." });
        }

        sensor.Name = request.Name;
        sensor.Type = request.Type;
        sensor.Description = request.Description;
        sensor.Unit = request.Unit;
        sensor.MinValue = request.MinValue;
        sensor.MaxValue = request.MaxValue;
        sensor.MachineId = request.MachineId;
        sensor.IsActive = request.IsActive;
        sensor.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var dto = new SensorDto
        {
            Id = sensor.Id,
            Name = sensor.Name,
            Type = sensor.Type,
            Description = sensor.Description,
            Unit = sensor.Unit,
            MinValue = sensor.MinValue,
            MaxValue = sensor.MaxValue,
            IsActive = sensor.IsActive,
            MachineId = sensor.MachineId,
            MachineName = machine.Name,
            ProductionLineId = machine.ProductionLineId,
            ProductionLineName = await _context.ProductionLines
                .Where(pl => pl.Id == machine.ProductionLineId)
                .Select(pl => pl.Name)
                .FirstOrDefaultAsync(),
            CreatedAt = sensor.CreatedAt,
            UpdatedAt = sensor.UpdatedAt,
            LastValue = sensor.LastValue,
            LastReadingAt = sensor.LastReadingAt
        };

        return Ok(dto);
    }

    /// <summary>
    /// Record a sensor reading
    /// </summary>
    [HttpPost("{id}/reading")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult> RecordReading(int id, [FromBody] SensorReadingRequest request)
    {
        var sensor = await _context.Sensors.FindAsync(id);
        if (sensor == null)
        {
            return NotFound(new { message = "Sensor não encontrado." });
        }

        if (!sensor.IsActive)
        {
            return BadRequest(new { message = "Sensor está inativo." });
        }

        // Validate value range
        if (sensor.MinValue.HasValue && request.Value < sensor.MinValue.Value)
        {
            _logger.LogWarning("Sensor {SensorId} reading {Value} is below minimum {MinValue}", id, request.Value, sensor.MinValue.Value);
        }

        if (sensor.MaxValue.HasValue && request.Value > sensor.MaxValue.Value)
        {
            _logger.LogWarning("Sensor {SensorId} reading {Value} is above maximum {MaxValue}", id, request.Value, sensor.MaxValue.Value);
        }

        sensor.LastValue = request.Value;
        sensor.LastReadingAt = DateTime.UtcNow;
        sensor.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        return Ok(new { message = "Leitura registrada com sucesso.", value = request.Value, timestamp = sensor.LastReadingAt });
    }

    /// <summary>
    /// Delete sensor
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult> Delete(int id)
    {
        var sensor = await _context.Sensors.FindAsync(id);
        if (sensor == null)
        {
            return NotFound(new { message = "Sensor não encontrado." });
        }

        _context.Sensors.Remove(sensor);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
