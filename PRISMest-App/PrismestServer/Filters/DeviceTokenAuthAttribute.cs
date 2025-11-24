using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using PrismestServer.Services;

namespace PrismestServer.Filters;

/// <summary>
/// Authorization filter that validates device authentication tokens
/// Looks for token in X-Device-Token header
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
public class DeviceTokenAuthAttribute : Attribute, IAsyncAuthorizationFilter
{
    public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
    {
        var tokenService = context.HttpContext.RequestServices.GetService<IDeviceTokenService>();
        if (tokenService == null)
        {
            context.Result = new StatusCodeResult(500);
            return;
        }

        // Get token from header
        if (!context.HttpContext.Request.Headers.TryGetValue("X-Device-Token", out var tokenHeader))
        {
            context.Result = new UnauthorizedObjectResult(new { message = "Device token is required. Include X-Device-Token header." });
            return;
        }

        var token = tokenHeader.ToString();
        var deviceId = await tokenService.ValidateTokenAsync(token);

        if (!deviceId.HasValue)
        {
            context.Result = new UnauthorizedObjectResult(new { message = "Invalid or inactive device token." });
            return;
        }

        // Store device ID in HttpContext items for use in controller
        context.HttpContext.Items["DeviceId"] = deviceId.Value;
    }
}
