using Microsoft.EntityFrameworkCore;
using PrismestServer.Models;

namespace PrismestServer.Data.Repositories;

public class DeviceRepository : IDeviceRepository
{
    private readonly PrismestDbContext _context;

    public DeviceRepository(PrismestDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Device>> GetAllAsync()
    {
        return await _context.Devices
            .Include(d => d.Sensors)
                .ThenInclude(s => s.Machine)
                    .ThenInclude(m => m.ProductionLine)
            .OrderBy(d => d.Name)
            .ToListAsync();
    }

    public async Task<Device?> GetByIdAsync(int id)
    {
        return await _context.Devices
            .Include(d => d.Sensors)
                .ThenInclude(s => s.Machine)
                    .ThenInclude(m => m.ProductionLine)
            .FirstOrDefaultAsync(d => d.Id == id);
    }

    public async Task<Device?> GetByDeviceIdAsync(string deviceId)
    {
        return await _context.Devices
            .Include(d => d.Sensors)
                .ThenInclude(s => s.Machine)
                    .ThenInclude(m => m.ProductionLine)
            .FirstOrDefaultAsync(d => d.DeviceId == deviceId);
    }

    public async Task<IEnumerable<Device>> GetBySensorIdAsync(int sensorId)
    {
        return await _context.Devices
            .Include(d => d.Sensors)
            .Where(d => d.Sensors.Any(s => s.Id == sensorId))
            .OrderBy(d => d.Name)
            .ToListAsync();
    }

    public async Task<IEnumerable<Device>> GetByStatusAsync(string status)
    {
        return await _context.Devices
            .Include(d => d.Sensors)
            .Where(d => d.Status == status)
            .OrderBy(d => d.Name)
            .ToListAsync();
    }

    public async Task<Device> CreateAsync(Device device)
    {
        device.CreatedAt = DateTime.UtcNow;
        _context.Devices.Add(device);
        await _context.SaveChangesAsync();
        
        // Reload with navigation properties
        return (await GetByIdAsync(device.Id))!;
    }

    public async Task<Device> UpdateAsync(Device device)
    {
        device.UpdatedAt = DateTime.UtcNow;
        _context.Devices.Update(device);
        await _context.SaveChangesAsync();
        
        // Reload with navigation properties
        return (await GetByIdAsync(device.Id))!;
    }

    public async Task<bool> DeleteAsync(int id)
    {
        var device = await _context.Devices.FindAsync(id);
        if (device == null)
        {
            return false;
        }

        _context.Devices.Remove(device);
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DeviceIdExistsAsync(string deviceId, int? excludeId = null)
    {
        var query = _context.Devices.Where(d => d.DeviceId == deviceId);
        
        if (excludeId.HasValue)
        {
            query = query.Where(d => d.Id != excludeId.Value);
        }

        return await query.AnyAsync();
    }

    public async Task<bool> UpdateStatusAsync(int id, string status)
    {
        var device = await _context.Devices.FindAsync(id);
        if (device == null)
        {
            return false;
        }

        device.Status = status;
        device.UpdatedAt = DateTime.UtcNow;
        
        if (status == "Online")
        {
            device.LastConnectionAt = DateTime.UtcNow;
        }

        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> UpdateConnectionTimeAsync(int id)
    {
        var device = await _context.Devices.FindAsync(id);
        if (device == null)
        {
            return false;
        }

        device.LastConnectionAt = DateTime.UtcNow;
        device.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> UpdateDataReceivedTimeAsync(int id)
    {
        var device = await _context.Devices.FindAsync(id);
        if (device == null)
        {
            return false;
        }

        device.LastDataReceivedAt = DateTime.UtcNow;
        device.UpdatedAt = DateTime.UtcNow;
        await _context.SaveChangesAsync();
        return true;
    }
}
