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
public class HistoryController(PrismestDbContext context, ILogger<HistoryController> logger) : ControllerBase
{
    // GET: api/history/sensor-readings
    [HttpGet("sensor-readings")]
    [ProducesResponseType(typeof(IEnumerable<SensorHistoryDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<SensorHistoryDto>>> GetSensorReadings(
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        [FromQuery] int? sensorId,
        [FromQuery] int? machineId,
        [FromQuery] int? productionLineId,
        [FromQuery] bool? alertsOnly,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var normalizedStartDate = NormalizeToUtc(startDate);
            var normalizedEndDate = NormalizeToUtc(endDate);

            var query = context.SensorHistory
                .Include(h => h.Sensor)
                    .ThenInclude(s => s.Machine)
                        .ThenInclude(m => m.ProductionLine)
                .AsQueryable();

            // Apply filters
            if (normalizedStartDate.HasValue)
                query = query.Where(h => h.Timestamp >= normalizedStartDate.Value);

            if (normalizedEndDate.HasValue)
                query = query.Where(h => h.Timestamp <= normalizedEndDate.Value);

            if (sensorId.HasValue)
                query = query.Where(h => h.SensorId == sensorId.Value);

            if (machineId.HasValue)
                query = query.Where(h => h.Sensor.MachineId == machineId.Value);

            if (productionLineId.HasValue)
                query = query.Where(h => h.Sensor.Machine.ProductionLineId == productionLineId.Value);

            if (alertsOnly == true)
                query = query.Where(h => h.IsAlert);

            // Order by timestamp descending
            query = query.OrderByDescending(h => h.Timestamp);

            // Apply pagination
            var totalCount = await query.CountAsync(cancellationToken);
            var readings = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(h => new SensorHistoryDto(
                    h.Id,
                    h.SensorId,
                    h.Sensor.Name,
                    h.Sensor.Type,
                    h.Sensor.Machine.Name,
                    h.Sensor.Machine.ProductionLine.Name,
                    h.Value,
                    h.Sensor.Unit,
                    h.Timestamp,
                    h.IsAlert,
                    h.Sensor.MinValue,
                    h.Sensor.MaxValue
                ))
                .ToListAsync(cancellationToken);

            var normalizedReadings = readings
                .Select(r => r with { Timestamp = DateTime.SpecifyKind(r.Timestamp, DateTimeKind.Utc) })
                .ToList();

            Response.Headers.Append("X-Total-Count", totalCount.ToString());
            Response.Headers.Append("X-Page", page.ToString());
            Response.Headers.Append("X-Page-Size", pageSize.ToString());

            return Ok(normalizedReadings);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro ao buscar histórico de leituras");
            return StatusCode(500, new { message = "Erro ao buscar histórico de leituras" });
        }
    }

    // GET: api/history/sensor-readings/{sensorId}
    [HttpGet("sensor-readings/{sensorId:int}")]
    [ProducesResponseType(typeof(IEnumerable<SensorHistoryDto>), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<IEnumerable<SensorHistoryDto>>> GetSensorReadingsById(
        int sensorId,
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        [FromQuery] int limit = 100,
        CancellationToken cancellationToken = default)
    {
        var normalizedStartDate = NormalizeToUtc(startDate);
        var normalizedEndDate = NormalizeToUtc(endDate);

        var sensor = await context.Sensors
            .Include(s => s.Machine)
                .ThenInclude(m => m.ProductionLine)
            .FirstOrDefaultAsync(s => s.Id == sensorId, cancellationToken);

        if (sensor == null)
            return NotFound(new { message = "Sensor não encontrado" });

        var query = context.SensorHistory
            .Where(h => h.SensorId == sensorId);

        if (normalizedStartDate.HasValue)
            query = query.Where(h => h.Timestamp >= normalizedStartDate.Value);

        if (normalizedEndDate.HasValue)
            query = query.Where(h => h.Timestamp <= normalizedEndDate.Value);

        var readings = await query
            .OrderByDescending(h => h.Timestamp)
            .Take(limit)
            .Select(h => new SensorHistoryDto(
                h.Id,
                h.SensorId,
                sensor.Name,
                sensor.Type,
                sensor.Machine.Name,
                sensor.Machine.ProductionLine.Name,
                h.Value,
                sensor.Unit,
                h.Timestamp,
                h.IsAlert,
                sensor.MinValue,
                sensor.MaxValue
            ))
            .ToListAsync(cancellationToken);

        var normalizedReadings = readings
            .Select(r => r with { Timestamp = DateTime.SpecifyKind(r.Timestamp, DateTimeKind.Utc) })
            .ToList();

        return Ok(normalizedReadings);
    }

    // POST: api/history/sensor-readings
    [HttpPost("sensor-readings")]
    [ProducesResponseType(typeof(SensorHistoryDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SensorHistoryDto>> CreateSensorReading(
        CreateSensorHistoryDto dto,
        CancellationToken cancellationToken = default)
    {
        var sensor = await context.Sensors
            .Include(s => s.Machine)
                .ThenInclude(m => m.ProductionLine)
            .FirstOrDefaultAsync(s => s.Id == dto.SensorId, cancellationToken);

        if (sensor == null)
            return NotFound(new { message = "Sensor não encontrado" });

        // Check if value is in alert range
        bool isAlert = false;
        if (sensor.MinValue.HasValue && dto.Value < sensor.MinValue.Value)
            isAlert = true;
        if (sensor.MaxValue.HasValue && dto.Value > sensor.MaxValue.Value)
            isAlert = true;

        var readingTimestamp = NormalizeToUtc(dto.Timestamp) ?? DateTime.UtcNow;

        var history = new SensorHistory
        {
            SensorId = dto.SensorId,
            Value = dto.Value,
            Timestamp = readingTimestamp,
            IsAlert = isAlert
        };

        context.SensorHistory.Add(history);

        // Update sensor's last reading
        sensor.LastValue = dto.Value;
        sensor.LastReadingAt = history.Timestamp;
        sensor.UpdatedAt = DateTime.UtcNow;

        await context.SaveChangesAsync(cancellationToken);

        // Create system event if alert
        if (isAlert)
        {
            var eventEntity = new SystemEvent
            {
                Type = "Alerta",
                Severity = "Alto",
                Source = "sensor",
                SourceId = sensor.Id.ToString(),
                SourceName = sensor.Name,
                Title = $"Valor fora do limite no sensor {sensor.Name}",
                Description = $"Valor registrado: {dto.Value:F2}{sensor.Unit}. Limites: {sensor.MinValue:F2} - {sensor.MaxValue:F2}",
                Timestamp = history.Timestamp,
                Resolved = false
            };
            context.SystemEvents.Add(eventEntity);
            await context.SaveChangesAsync(cancellationToken);
        }

        var resultDto = new SensorHistoryDto(
            history.Id,
            sensor.Id,
            sensor.Name,
            sensor.Type,
            sensor.Machine.Name,
            sensor.Machine.ProductionLine.Name,
            history.Value,
            sensor.Unit,
            history.Timestamp,
            history.IsAlert,
            sensor.MinValue,
            sensor.MaxValue
        );

        return CreatedAtAction(nameof(GetSensorReadingsById), new { sensorId = sensor.Id }, resultDto);
    }

    // GET: api/history/events
    [HttpGet("events")]
    [ProducesResponseType(typeof(IEnumerable<SystemEventDto>), StatusCodes.Status200OK)]
    public async Task<ActionResult<IEnumerable<SystemEventDto>>> GetSystemEvents(
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        [FromQuery] string? type,
        [FromQuery] string? severity,
        [FromQuery] bool? unresolvedOnly,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 100,
        CancellationToken cancellationToken = default)
    {
        try
        {
            var query = context.SystemEvents.AsQueryable();

            // Apply filters
            if (startDate.HasValue)
                query = query.Where(e => e.Timestamp >= startDate.Value);

            if (endDate.HasValue)
                query = query.Where(e => e.Timestamp <= endDate.Value);

            if (!string.IsNullOrWhiteSpace(type))
                query = query.Where(e => e.Type == type);

            if (!string.IsNullOrWhiteSpace(severity))
                query = query.Where(e => e.Severity == severity);

            if (unresolvedOnly == true)
                query = query.Where(e => !e.Resolved);

            // Order by timestamp descending
            query = query.OrderByDescending(e => e.Timestamp);

            // Apply pagination
            var totalCount = await query.CountAsync(cancellationToken);
            var events = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(e => new SystemEventDto(
                    e.Id,
                    e.Timestamp,
                    e.Type,
                    e.Severity,
                    e.Source,
                    e.SourceId,
                    e.SourceName,
                    e.Title,
                    e.Description,
                    e.User,
                    e.Resolved,
                    e.ResolvedAt,
                    e.ResolvedBy,
                    e.Notes
                ))
                .ToListAsync(cancellationToken);

            var normalizedEvents = events
                .Select(e => e with
                {
                    Timestamp = DateTime.SpecifyKind(e.Timestamp, DateTimeKind.Utc),
                    ResolvedAt = e.ResolvedAt.HasValue
                        ? DateTime.SpecifyKind(e.ResolvedAt.Value, DateTimeKind.Utc)
                        : e.ResolvedAt
                })
                .ToList();

            Response.Headers.Append("X-Total-Count", totalCount.ToString());
            Response.Headers.Append("X-Page", page.ToString());
            Response.Headers.Append("X-Page-Size", pageSize.ToString());

            return Ok(normalizedEvents);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Erro ao buscar eventos do sistema");
            return StatusCode(500, new { message = "Erro ao buscar eventos do sistema" });
        }
    }

    // GET: api/history/events/{id}
    [HttpGet("events/{id:long}")]
    [ProducesResponseType(typeof(SystemEventDto), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SystemEventDto>> GetSystemEvent(
        long id,
        CancellationToken cancellationToken = default)
    {
        var eventEntity = await context.SystemEvents.FindAsync([id], cancellationToken);

        if (eventEntity == null)
            return NotFound(new { message = "Evento não encontrado" });

        var dto = new SystemEventDto(
            eventEntity.Id,
            eventEntity.Timestamp,
            eventEntity.Type,
            eventEntity.Severity,
            eventEntity.Source,
            eventEntity.SourceId,
            eventEntity.SourceName,
            eventEntity.Title,
            eventEntity.Description,
            eventEntity.User,
            eventEntity.Resolved,
            eventEntity.ResolvedAt,
            eventEntity.ResolvedBy,
            eventEntity.Notes
        );

        return Ok(dto with
        {
            Timestamp = DateTime.SpecifyKind(dto.Timestamp, DateTimeKind.Utc),
            ResolvedAt = dto.ResolvedAt.HasValue
                ? DateTime.SpecifyKind(dto.ResolvedAt.Value, DateTimeKind.Utc)
                : dto.ResolvedAt
        });
    }

    // POST: api/history/events
    [HttpPost("events")]
    [Authorize(Roles = "Admin,Operator")]
    [ProducesResponseType(typeof(SystemEventDto), StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<SystemEventDto>> CreateSystemEvent(
        CreateSystemEventDto dto,
        CancellationToken cancellationToken = default)
    {
        var eventEntity = new SystemEvent
        {
            Type = dto.Type,
            Severity = dto.Severity,
            Source = dto.Source,
            SourceId = dto.SourceId,
            SourceName = dto.SourceName,
            Title = dto.Title,
            Description = dto.Description,
            User = dto.User ?? User.Identity?.Name,
            Timestamp = DateTime.UtcNow,
            Resolved = false
        };

        context.SystemEvents.Add(eventEntity);
        await context.SaveChangesAsync(cancellationToken);

        var resultDto = new SystemEventDto(
            eventEntity.Id,
            eventEntity.Timestamp,
            eventEntity.Type,
            eventEntity.Severity,
            eventEntity.Source,
            eventEntity.SourceId,
            eventEntity.SourceName,
            eventEntity.Title,
            eventEntity.Description,
            eventEntity.User,
            eventEntity.Resolved,
            eventEntity.ResolvedAt,
            eventEntity.ResolvedBy,
            eventEntity.Notes
        );

        var normalizedResult = resultDto with
        {
            Timestamp = DateTime.SpecifyKind(resultDto.Timestamp, DateTimeKind.Utc),
            ResolvedAt = resultDto.ResolvedAt.HasValue
                ? DateTime.SpecifyKind(resultDto.ResolvedAt.Value, DateTimeKind.Utc)
                : resultDto.ResolvedAt
        };

        return CreatedAtAction(nameof(GetSystemEvent), new { id = eventEntity.Id }, normalizedResult);
    }

    // PUT: api/history/events/{id}/resolve
    [HttpPut("events/{id:long}/resolve")]
    [Authorize(Roles = "Admin,Operator")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ResolveEvent(
        long id,
        ResolveEventDto dto,
        CancellationToken cancellationToken = default)
    {
        var eventEntity = await context.SystemEvents.FindAsync([id], cancellationToken);

        if (eventEntity == null)
            return NotFound(new { message = "Evento não encontrado" });

        if (eventEntity.Resolved)
            return BadRequest(new { message = "Evento já foi resolvido" });

        eventEntity.Resolved = true;
        eventEntity.ResolvedAt = DateTime.UtcNow;
        eventEntity.ResolvedBy = dto.ResolvedBy;
        eventEntity.Notes = dto.Notes;

        await context.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    // DELETE: api/history/events/{id}
    [HttpDelete("events/{id:long}")]
    [Authorize(Roles = "Admin")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeleteEvent(
        long id,
        CancellationToken cancellationToken = default)
    {
        var eventEntity = await context.SystemEvents.FindAsync([id], cancellationToken);

        if (eventEntity == null)
            return NotFound(new { message = "Evento não encontrado" });

        context.SystemEvents.Remove(eventEntity);
        await context.SaveChangesAsync(cancellationToken);

        return NoContent();
    }

    // GET: api/history/statistics
    [HttpGet("statistics")]
    [ProducesResponseType(typeof(object), StatusCodes.Status200OK)]
    public async Task<ActionResult> GetStatistics(
        [FromQuery] DateTime? startDate,
        [FromQuery] DateTime? endDate,
        CancellationToken cancellationToken = default)
    {
        var eventsQuery = context.SystemEvents.AsQueryable();
        var readingsQuery = context.SensorHistory.AsQueryable();

        var normalizedStart = NormalizeToUtc(startDate);
        var normalizedEnd = NormalizeToUtc(endDate);

        if (normalizedStart.HasValue)
        {
            eventsQuery = eventsQuery.Where(e => e.Timestamp >= normalizedStart.Value);
            readingsQuery = readingsQuery.Where(r => r.Timestamp >= normalizedStart.Value);
        }

        if (normalizedEnd.HasValue)
        {
            eventsQuery = eventsQuery.Where(e => e.Timestamp <= normalizedEnd.Value);
            readingsQuery = readingsQuery.Where(r => r.Timestamp <= normalizedEnd.Value);
        }

        var stats = new
        {
            totalEvents = await eventsQuery.CountAsync(cancellationToken),
            unresolvedEvents = await eventsQuery.CountAsync(e => !e.Resolved, cancellationToken),
            criticalEvents = await eventsQuery.CountAsync(e => e.Severity == "Crítico", cancellationToken),
            totalReadings = await readingsQuery.CountAsync(cancellationToken),
            alertReadings = await readingsQuery.CountAsync(r => r.IsAlert, cancellationToken),
            eventsByType = await eventsQuery
                .GroupBy(e => e.Type)
                .Select(g => new { type = g.Key, count = g.Count() })
                .ToListAsync(cancellationToken),
            eventsBySeverity = await eventsQuery
                .GroupBy(e => e.Severity)
                .Select(g => new { severity = g.Key, count = g.Count() })
                .ToListAsync(cancellationToken)
        };

        return Ok(stats);
    }

    private static DateTime? NormalizeToUtc(DateTime? value)
    {
        if (!value.HasValue)
        {
            return null;
        }

        var dateTime = value.Value;
        return dateTime.Kind switch
        {
            DateTimeKind.Utc => dateTime,
            DateTimeKind.Local => dateTime.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dateTime, DateTimeKind.Utc)
        };
    }
}
