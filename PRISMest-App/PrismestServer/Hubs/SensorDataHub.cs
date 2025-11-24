using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;

namespace PrismestServer.Hubs;

/// <summary>
/// SignalR Hub for broadcasting real-time sensor data updates to connected clients
/// </summary>
[Authorize]
public class SensorDataHub : Hub
{
    private readonly ILogger<SensorDataHub> _logger;

    public SensorDataHub(ILogger<SensorDataHub> logger)
    {
        _logger = logger;
    }

    public override async Task OnConnectedAsync()
    {
        var userId = Context.UserIdentifier;
        var connectionId = Context.ConnectionId;
        
        _logger.LogInformation("Client connected to SensorDataHub. ConnectionId: {ConnectionId}, UserId: {UserId}", 
            connectionId, userId);
        
        await base.OnConnectedAsync();
    }

    public override async Task OnDisconnectedAsync(Exception? exception)
    {
        var connectionId = Context.ConnectionId;
        
        if (exception != null)
        {
            _logger.LogError(exception, "Client disconnected from SensorDataHub with error. ConnectionId: {ConnectionId}", 
                connectionId);
        }
        else
        {
            _logger.LogInformation("Client disconnected from SensorDataHub. ConnectionId: {ConnectionId}", 
                connectionId);
        }
        
        await base.OnDisconnectedAsync(exception);
    }

    /// <summary>
    /// Allows clients to subscribe to updates for a specific production line
    /// </summary>
    public async Task SubscribeToProductionLine(int productionLineId)
    {
        var groupName = $"ProductionLine_{productionLineId}";
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} subscribed to production line {ProductionLineId}", 
            Context.ConnectionId, productionLineId);
    }

    /// <summary>
    /// Allows clients to unsubscribe from updates for a specific production line
    /// </summary>
    public async Task UnsubscribeFromProductionLine(int productionLineId)
    {
        var groupName = $"ProductionLine_{productionLineId}";
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} unsubscribed from production line {ProductionLineId}", 
            Context.ConnectionId, productionLineId);
    }

    /// <summary>
    /// Allows clients to subscribe to updates for a specific machine
    /// </summary>
    public async Task SubscribeToMachine(int machineId)
    {
        var groupName = $"Machine_{machineId}";
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} subscribed to machine {MachineId}", 
            Context.ConnectionId, machineId);
    }

    /// <summary>
    /// Allows clients to unsubscribe from updates for a specific machine
    /// </summary>
    public async Task UnsubscribeFromMachine(int machineId)
    {
        var groupName = $"Machine_{machineId}";
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} unsubscribed from machine {MachineId}", 
            Context.ConnectionId, machineId);
    }

    /// <summary>
    /// Allows clients to subscribe to updates for a specific sensor
    /// </summary>
    public async Task SubscribeToSensor(int sensorId)
    {
        var groupName = $"Sensor_{sensorId}";
        await Groups.AddToGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} subscribed to sensor {SensorId}", 
            Context.ConnectionId, sensorId);
    }

    /// <summary>
    /// Allows clients to unsubscribe from updates for a specific sensor
    /// </summary>
    public async Task UnsubscribeFromSensor(int sensorId)
    {
        var groupName = $"Sensor_{sensorId}";
        await Groups.RemoveFromGroupAsync(Context.ConnectionId, groupName);
        
        _logger.LogInformation("Client {ConnectionId} unsubscribed from sensor {SensorId}", 
            Context.ConnectionId, sensorId);
    }
}
