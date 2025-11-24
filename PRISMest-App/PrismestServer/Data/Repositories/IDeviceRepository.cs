using PrismestServer.Models;

namespace PrismestServer.Data.Repositories;

public interface IDeviceRepository
{
    Task<IEnumerable<Device>> GetAllAsync();
    Task<Device?> GetByIdAsync(int id);
    Task<Device?> GetByDeviceIdAsync(string deviceId);
    Task<IEnumerable<Device>> GetBySensorIdAsync(int sensorId);
    Task<IEnumerable<Device>> GetByStatusAsync(string status);
    Task<Device> CreateAsync(Device device);
    Task<Device> UpdateAsync(Device device);
    Task<bool> DeleteAsync(int id);
    Task<bool> DeviceIdExistsAsync(string deviceId, int? excludeId = null);
    Task<bool> UpdateStatusAsync(int id, string status);
    Task<bool> UpdateConnectionTimeAsync(int id);
    Task<bool> UpdateDataReceivedTimeAsync(int id);
}
