namespace PrismestServer.Services;

public interface IDeviceTokenService
{
    /// <summary>
    /// Generates a secure random token for device authentication
    /// </summary>
    string GenerateToken();
    
    /// <summary>
    /// Validates a device token and returns the associated device ID
    /// </summary>
    Task<int?> ValidateTokenAsync(string token);
}
