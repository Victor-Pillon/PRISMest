# Prismest - Industrial IoT Monitoring Platform

A full-stack web application for monitoring and managing industrial IoT devices and sensors in production environments.

## Features

- 🔐 **Role-based Authentication** - Admin, Operator, and Viewer roles
- 🏭 **Production Line Management** - Organize machines into production lines
- 🤖 **IoT Device Management** - Register and monitor IoT devices
- 📊 **Sensor Monitoring** - Track sensor readings in real-time
- 🔑 **Device Token Authentication** - Secure token-based auth for IoT devices
- 📈 **Data Visualization** - View sensor data and device status
- 🚨 **Status Monitoring** - Real-time device health monitoring

## Architecture

### Backend (ASP.NET Core 8.0)
- RESTful API with Entity Framework Core
- SQLite database
- JWT authentication for users
- Device token authentication for IoT devices
- Repository pattern with dependency injection

### Frontend (Angular 18)
- Modern responsive UI
- Real-time data updates
- Role-based access control
- Device and sensor management dashboards

## Getting Started

### Prerequisites
- .NET 8.0 SDK
- Node.js 18+ (for Angular)
- SQLite

### Backend Setup

```bash
cd PrismestServer
dotnet restore
dotnet ef database update
dotnet run
```

Server runs on: `http://localhost:5172`

Default admin credentials:
- Username: `admin`
- Password: `Admin@123`

### Frontend Setup

```bash
cd PrismestClient
npm install
ng serve
```

App runs on: `http://localhost:4200`

## Device Token Authentication

Prismest uses a secure token-based authentication system for IoT devices:

1. **Create a device** via the web interface or API
2. **Receive a unique device token** (shown only once!)
3. **Configure your device** with the token
4. **Device communicates** using the token (no user credentials needed)

### Quick Example

```bash
# Device sends heartbeat
curl -X POST http://localhost:5172/api/device-data/heartbeat \
  -H "X-Device-Token: your-device-token"

# Device reports sensor data
curl -X POST http://localhost:5172/api/device-data/sensor-reading \
  -H "X-Device-Token: your-device-token" \
  -H "Content-Type: application/json" \
  -d '{"value": 23.5}'
```

### Documentation
- 📖 [Device Token Authentication Guide](DEVICE_TOKEN_AUTH.md) - Complete guide
- 🚀 [Quick Reference](DEVICE_TOKEN_QUICK_REF.md) - Fast setup guide
- 📋 [Implementation Details](DEVICE_TOKEN_IMPLEMENTATION.md) - Technical details

### Testing IoT Devices
Use the included simulator to test device operations:

```bash
./simulate-device-token.sh
```

## API Documentation

Access Swagger UI at: `http://localhost:5172/swagger`

### Main Endpoints

#### User Authentication
- `POST /api/Auth/login` - User login
- `POST /api/Auth/register` - Register new user

#### Device Management (User JWT)
- `GET /api/devices` - List devices
- `POST /api/devices` - Create device (returns token)
- `PUT /api/devices/{id}` - Update device
- `POST /api/devices/{id}/refresh-token` - Refresh device token

#### Device Operations (Device Token)
- `POST /api/device-data/heartbeat` - Device heartbeat
- `POST /api/device-data/sensor-reading` - Report sensor data
- `POST /api/device-data/status` - Update device status
- `GET /api/device-data/info` - Get device info

#### Sensors
- `GET /api/sensors` - List sensors
- `POST /api/sensors` - Create sensor
- `PUT /api/sensors/{id}` - Update sensor

#### Machines & Production Lines
- `GET /api/machines` - List machines
- `GET /api/productionlines` - List production lines

## Project Structure

```
AiPrismest/
├── PrismestServer/           # ASP.NET Core API
│   ├── Controllers/          # API controllers
│   ├── Models/              # Entity models
│   ├── DTOs/                # Data transfer objects
│   ├── Services/            # Business logic
│   ├── Filters/             # Auth filters
│   ├── Data/                # DbContext & repositories
│   └── Migrations/          # EF migrations
├── PrismestClient/          # Angular frontend
│   └── src/app/
│       ├── services/        # API services
│       ├── guards/          # Route guards
│       ├── interceptors/    # HTTP interceptors
│       ├── models/          # TypeScript models
│       └── [features]/      # Feature modules
├── simulate-device-token.sh # Device simulator
└── *.md                     # Documentation
```

## Security Features

### User Authentication
- JWT tokens for web/mobile users
- Role-based authorization (Admin, Operator, Viewer)
- Password hashing with Identity framework
- Token expiration and refresh

### Device Authentication
- 256-bit cryptographic random tokens
- Unique token per device
- Token refresh capability
- Inactive device blocking
- Header-based authentication (`X-Device-Token`)

## Development

### Database Migrations

Create new migration:
```bash
dotnet ef migrations add MigrationName
```

Apply migrations:
```bash
dotnet ef database update
```

### Building for Production

Backend:
```bash
dotnet publish -c Release
```

Frontend:
```bash
ng build --configuration production
```

## Testing

### Backend Tests
```bash
cd PrismestServer
dotnet test
```

### Frontend Tests
```bash
cd PrismestClient
ng test
```

### Device Simulation
```bash
./simulate-device-token.sh
```

## Deployment

### Docker (Coming Soon)
```bash
docker-compose up
```

### Manual Deployment
1. Build both projects for production
2. Configure connection strings
3. Set up HTTPS certificates
4. Deploy to hosting platform
5. Update CORS settings

## Contributing

1. Fork the repository
2. Create a feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## License

[Your License Here]

## Support

For issues or questions:
- Check the documentation in the `/docs` folder
- Review Swagger API docs
- Use the device simulator for testing
- Check server logs for errors

## Roadmap

- [ ] Real-time WebSocket updates
- [ ] Advanced analytics dashboard
- [ ] Mobile app (React Native)
- [ ] Multi-tenancy support
- [ ] Alert and notification system
- [ ] Historical data charting
- [ ] Export reports (PDF, Excel)
- [ ] Token hashing in database
- [ ] Token expiration policies
