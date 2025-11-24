using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using PrismestServer.Data;

namespace PrismestServer.Services;

public class DeviceTokenService : IDeviceTokenService
{
    private readonly PrismestDbContext _context;

    public DeviceTokenService(PrismestDbContext context)
    {
        _context = context;
    }

    /// <summary>
    /// Generates a secure random token using cryptographic random number generator
    /// Returns a 64-character hex string (256 bits of entropy)
    /// </summary>
    public string GenerateToken()
    {
        var tokenBytes = new byte[32]; // 256 bits
        using (var rng = RandomNumberGenerator.Create())
        {
            rng.GetBytes(tokenBytes);
        }
        return Convert.ToHexString(tokenBytes);
    }

    /// <summary>
    /// Validates a device token and returns the associated device ID if valid
    /// </summary>
    public async Task<int?> ValidateTokenAsync(string token)
    {
        if (string.IsNullOrWhiteSpace(token))
        {
            return null;
        }

        var device = await _context.Devices
            .Where(d => d.AuthToken == token && d.IsActive)
            .Select(d => new { d.Id })
            .FirstOrDefaultAsync();

        return device?.Id;
    }
}
