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
public class MachinesController : ControllerBase
{
    private readonly PrismestDbContext _context;
    private readonly ILogger<MachinesController> _logger;

    public MachinesController(PrismestDbContext context, ILogger<MachinesController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Get all machines
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<MachineDto>>> GetAll([FromQuery] int? productionLineId = null)
    {
        var query = _context.Machines
            .Include(m => m.ProductionLine)
            .Include(m => m.Sensors)
            .AsQueryable();

        if (productionLineId.HasValue)
        {
            query = query.Where(m => m.ProductionLineId == productionLineId.Value);
        }

        var machines = await query
            .OrderBy(m => m.ProductionLine.Name)
            .ThenBy(m => m.Name)
            .Select(m => new MachineDto
            {
                Id = m.Id,
                Name = m.Name,
                Description = m.Description,
                Model = m.Model,
                Manufacturer = m.Manufacturer,
                IsActive = m.IsActive,
                ProductionLineId = m.ProductionLineId,
                ProductionLineName = m.ProductionLine.Name,
                CreatedAt = m.CreatedAt,
                UpdatedAt = m.UpdatedAt,
                SensorCount = m.Sensors.Count
            })
            .ToListAsync();

        return Ok(machines);
    }

    /// <summary>
    /// Get machine by ID with sensors
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<MachineDetailsDto>> GetById(int id)
    {
        var machine = await _context.Machines
            .Include(m => m.ProductionLine)
            .Include(m => m.Sensors)
            .FirstOrDefaultAsync(m => m.Id == id);

        if (machine == null)
        {
            return NotFound(new { message = "Máquina não encontrada." });
        }

        var dto = new MachineDetailsDto
        {
            Id = machine.Id,
            Name = machine.Name,
            Description = machine.Description,
            Model = machine.Model,
            Manufacturer = machine.Manufacturer,
            IsActive = machine.IsActive,
            ProductionLineId = machine.ProductionLineId,
            ProductionLineName = machine.ProductionLine.Name,
            CreatedAt = machine.CreatedAt,
            UpdatedAt = machine.UpdatedAt,
            Sensors = machine.Sensors.Select(s => new SensorDto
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
                MachineName = machine.Name,
                CreatedAt = s.CreatedAt,
                UpdatedAt = s.UpdatedAt,
                LastValue = s.LastValue,
                LastReadingAt = s.LastReadingAt
            }).ToList()
        };

        return Ok(dto);
    }

    /// <summary>
    /// Create a new machine
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<MachineDto>> Create([FromBody] CreateMachineRequest request)
    {
        // Validate production line exists
        var productionLine = await _context.ProductionLines.FindAsync(request.ProductionLineId);
        if (productionLine == null)
        {
            return BadRequest(new { message = "Linha de produção não encontrada." });
        }

        // Check if name already exists in the same production line
        if (await _context.Machines.AnyAsync(m => m.Name == request.Name && m.ProductionLineId == request.ProductionLineId))
        {
            return BadRequest(new { message = "Já existe uma máquina com esse nome nesta linha de produção." });
        }

        var machine = new Machine
        {
            Name = request.Name,
            Description = request.Description,
            Model = request.Model,
            Manufacturer = request.Manufacturer,
            ProductionLineId = request.ProductionLineId,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _context.Machines.Add(machine);
        await _context.SaveChangesAsync();

        var dto = new MachineDto
        {
            Id = machine.Id,
            Name = machine.Name,
            Description = machine.Description,
            Model = machine.Model,
            Manufacturer = machine.Manufacturer,
            IsActive = machine.IsActive,
            ProductionLineId = machine.ProductionLineId,
            ProductionLineName = productionLine.Name,
            CreatedAt = machine.CreatedAt,
            UpdatedAt = machine.UpdatedAt,
            SensorCount = 0
        };

        return CreatedAtAction(nameof(GetById), new { id = machine.Id }, dto);
    }

    /// <summary>
    /// Update machine
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<MachineDto>> Update(int id, [FromBody] UpdateMachineRequest request)
    {
        var machine = await _context.Machines
            .Include(m => m.ProductionLine)
            .FirstOrDefaultAsync(m => m.Id == id);

        if (machine == null)
        {
            return NotFound(new { message = "Máquina não encontrada." });
        }

        // Validate production line exists
        var productionLine = await _context.ProductionLines.FindAsync(request.ProductionLineId);
        if (productionLine == null)
        {
            return BadRequest(new { message = "Linha de produção não encontrada." });
        }

        // Check if name already exists (excluding current machine)
        if (await _context.Machines.AnyAsync(m => m.Name == request.Name && m.ProductionLineId == request.ProductionLineId && m.Id != id))
        {
            return BadRequest(new { message = "Já existe uma máquina com esse nome nesta linha de produção." });
        }

        machine.Name = request.Name;
        machine.Description = request.Description;
        machine.Model = request.Model;
        machine.Manufacturer = request.Manufacturer;
        machine.ProductionLineId = request.ProductionLineId;
        machine.IsActive = request.IsActive;
        machine.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var dto = new MachineDto
        {
            Id = machine.Id,
            Name = machine.Name,
            Description = machine.Description,
            Model = machine.Model,
            Manufacturer = machine.Manufacturer,
            IsActive = machine.IsActive,
            ProductionLineId = machine.ProductionLineId,
            ProductionLineName = productionLine.Name,
            CreatedAt = machine.CreatedAt,
            UpdatedAt = machine.UpdatedAt,
            SensorCount = await _context.Sensors.CountAsync(s => s.MachineId == id)
        };

        return Ok(dto);
    }

    /// <summary>
    /// Delete machine
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult> Delete(int id)
    {
        var machine = await _context.Machines
            .Include(m => m.Sensors)
            .FirstOrDefaultAsync(m => m.Id == id);

        if (machine == null)
        {
            return NotFound(new { message = "Máquina não encontrada." });
        }

        if (machine.Sensors.Any())
        {
            return BadRequest(new { message = "Não é possível excluir uma máquina com sensores associados." });
        }

        _context.Machines.Remove(machine);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
