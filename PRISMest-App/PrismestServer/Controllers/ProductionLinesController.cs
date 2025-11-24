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
public class ProductionLinesController : ControllerBase
{
    private readonly PrismestDbContext _context;
    private readonly ILogger<ProductionLinesController> _logger;

    public ProductionLinesController(PrismestDbContext context, ILogger<ProductionLinesController> logger)
    {
        _context = context;
        _logger = logger;
    }

    /// <summary>
    /// Get all production lines
    /// </summary>
    [HttpGet]
    public async Task<ActionResult<IEnumerable<ProductionLineDto>>> GetAll()
    {
        var lines = await _context.ProductionLines
            .Include(pl => pl.Machines)
            .OrderBy(pl => pl.Name)
            .Select(pl => new ProductionLineDto
            {
                Id = pl.Id,
                Name = pl.Name,
                Description = pl.Description,
                IsActive = pl.IsActive,
                CreatedAt = pl.CreatedAt,
                UpdatedAt = pl.UpdatedAt,
                MachineCount = pl.Machines.Count
            })
            .ToListAsync();

        return Ok(lines);
    }

    /// <summary>
    /// Get production line by ID with machines
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<ProductionLineDetailsDto>> GetById(int id)
    {
        var line = await _context.ProductionLines
            .Include(pl => pl.Machines)
                .ThenInclude(m => m.Sensors)
            .FirstOrDefaultAsync(pl => pl.Id == id);

        if (line == null)
        {
            return NotFound(new { message = "Linha de produção não encontrada." });
        }

        var dto = new ProductionLineDetailsDto
        {
            Id = line.Id,
            Name = line.Name,
            Description = line.Description,
            IsActive = line.IsActive,
            CreatedAt = line.CreatedAt,
            UpdatedAt = line.UpdatedAt,
            Machines = line.Machines.Select(m => new MachineDto
            {
                Id = m.Id,
                Name = m.Name,
                Description = m.Description,
                Model = m.Model,
                Manufacturer = m.Manufacturer,
                IsActive = m.IsActive,
                ProductionLineId = m.ProductionLineId,
                ProductionLineName = line.Name,
                CreatedAt = m.CreatedAt,
                UpdatedAt = m.UpdatedAt,
                SensorCount = m.Sensors.Count
            }).ToList()
        };

        return Ok(dto);
    }

    /// <summary>
    /// Create a new production line
    /// </summary>
    [HttpPost]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<ProductionLineDto>> Create([FromBody] CreateProductionLineRequest request)
    {
        // Check if name already exists
        if (await _context.ProductionLines.AnyAsync(pl => pl.Name == request.Name))
        {
            return BadRequest(new { message = "Já existe uma linha de produção com esse nome." });
        }

        var line = new ProductionLine
        {
            Name = request.Name,
            Description = request.Description,
            IsActive = request.IsActive,
            CreatedAt = DateTime.UtcNow
        };

        _context.ProductionLines.Add(line);
        await _context.SaveChangesAsync();

        var dto = new ProductionLineDto
        {
            Id = line.Id,
            Name = line.Name,
            Description = line.Description,
            IsActive = line.IsActive,
            CreatedAt = line.CreatedAt,
            UpdatedAt = line.UpdatedAt,
            MachineCount = 0
        };

        return CreatedAtAction(nameof(GetById), new { id = line.Id }, dto);
    }

    /// <summary>
    /// Update production line
    /// </summary>
    [HttpPut("{id}")]
    [Authorize(Roles = "Admin,Operator")]
    public async Task<ActionResult<ProductionLineDto>> Update(int id, [FromBody] UpdateProductionLineRequest request)
    {
        var line = await _context.ProductionLines.FindAsync(id);
        if (line == null)
        {
            return NotFound(new { message = "Linha de produção não encontrada." });
        }

        // Check if name already exists (excluding current line)
        if (await _context.ProductionLines.AnyAsync(pl => pl.Name == request.Name && pl.Id != id))
        {
            return BadRequest(new { message = "Já existe uma linha de produção com esse nome." });
        }

        line.Name = request.Name;
        line.Description = request.Description;
        line.IsActive = request.IsActive;
        line.UpdatedAt = DateTime.UtcNow;

        await _context.SaveChangesAsync();

        var dto = new ProductionLineDto
        {
            Id = line.Id,
            Name = line.Name,
            Description = line.Description,
            IsActive = line.IsActive,
            CreatedAt = line.CreatedAt,
            UpdatedAt = line.UpdatedAt,
            MachineCount = await _context.Machines.CountAsync(m => m.ProductionLineId == id)
        };

        return Ok(dto);
    }

    /// <summary>
    /// Delete production line
    /// </summary>
    [HttpDelete("{id}")]
    [Authorize(Roles = "Admin")]
    public async Task<ActionResult> Delete(int id)
    {
        var line = await _context.ProductionLines
            .Include(pl => pl.Machines)
            .FirstOrDefaultAsync(pl => pl.Id == id);

        if (line == null)
        {
            return NotFound(new { message = "Linha de produção não encontrada." });
        }

        if (line.Machines.Any())
        {
            return BadRequest(new { message = "Não é possível excluir uma linha de produção com máquinas associadas." });
        }

        _context.ProductionLines.Remove(line);
        await _context.SaveChangesAsync();

        return NoContent();
    }
}
