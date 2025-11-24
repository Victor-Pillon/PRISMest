using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage.ValueConversion;
using PrismestServer.Models;

namespace PrismestServer.Data;

public class PrismestDbContext(DbContextOptions<PrismestDbContext> options) 
    : IdentityDbContext<ApplicationUser>(options)
{
    private static readonly ValueConverter<DateTime, DateTime> DateTimeUtcConverter = new(
        v => EnsureUtc(v),
        v => DateTime.SpecifyKind(v, DateTimeKind.Utc));

    private static readonly ValueConverter<DateTime?, DateTime?> NullableDateTimeUtcConverter = new(
        v => v.HasValue ? EnsureUtc(v.Value) : v,
        v => v.HasValue ? DateTime.SpecifyKind(v.Value, DateTimeKind.Utc) : v);

    public DbSet<ProductionLine> ProductionLines { get; set; }
    public DbSet<Machine> Machines { get; set; }
    public DbSet<Sensor> Sensors { get; set; }
    public DbSet<Device> Devices { get; set; }
    public DbSet<SensorHistory> SensorHistory { get; set; }
    public DbSet<SystemEvent> SystemEvents { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Configure ApplicationUser
        modelBuilder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(e => e.FullName).HasMaxLength(100);
            entity.HasIndex(e => e.Email).IsUnique();
        });

        // Rename Identity tables to Portuguese (optional)
        modelBuilder.Entity<ApplicationUser>().ToTable("Users");

        // Configure ProductionLine
        modelBuilder.Entity<ProductionLine>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.HasIndex(e => e.Name).IsUnique();
            
            entity.HasMany(e => e.Machines)
                .WithOne(e => e.ProductionLine)
                .HasForeignKey(e => e.ProductionLineId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Configure Machine
        modelBuilder.Entity<Machine>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.Model).HasMaxLength(100);
            entity.Property(e => e.Manufacturer).HasMaxLength(100);
            
            entity.HasMany(e => e.Sensors)
                .WithOne(e => e.Machine)
                .HasForeignKey(e => e.MachineId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Configure Sensor
        modelBuilder.Entity<Sensor>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.Type).IsRequired().HasMaxLength(50);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.Unit).HasMaxLength(20);
        });

        // Configure Device
        modelBuilder.Entity<Device>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.Property(e => e.Name).IsRequired().HasMaxLength(100);
            entity.Property(e => e.DeviceId).IsRequired().HasMaxLength(100);
            entity.Property(e => e.Type).HasMaxLength(50);
            entity.Property(e => e.Description).HasMaxLength(500);
            entity.Property(e => e.Manufacturer).HasMaxLength(100);
            entity.Property(e => e.Model).HasMaxLength(100);
            entity.Property(e => e.SerialNumber).HasMaxLength(50);
            entity.Property(e => e.FirmwareVersion).HasMaxLength(100);
            entity.Property(e => e.Status).IsRequired().HasMaxLength(20);
            entity.HasIndex(e => e.DeviceId).IsUnique();
            
            entity.HasMany(e => e.Sensors)
                .WithOne(e => e.Device)
                .HasForeignKey(e => e.DeviceId)
                .OnDelete(DeleteBehavior.SetNull);
        });

        // Configure SensorHistory
        modelBuilder.Entity<SensorHistory>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => new { e.SensorId, e.Timestamp });
            entity.HasIndex(e => e.Timestamp);
            
            entity.HasOne(e => e.Sensor)
                .WithMany()
                .HasForeignKey(e => e.SensorId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        // Configure SystemEvent
        modelBuilder.Entity<SystemEvent>(entity =>
        {
            entity.HasKey(e => e.Id);
            entity.HasIndex(e => e.Timestamp);
            entity.HasIndex(e => new { e.Type, e.Timestamp });
            entity.HasIndex(e => new { e.Severity, e.Resolved });
            entity.HasIndex(e => new { e.Source, e.SourceId });
        });

        ApplyUtcDateTimeConverter(modelBuilder);
    }

    private static void ApplyUtcDateTimeConverter(ModelBuilder modelBuilder)
    {
        foreach (var entityType in modelBuilder.Model.GetEntityTypes())
        {
            foreach (var property in entityType.GetProperties())
            {
                if (property.ClrType == typeof(DateTime))
                {
                    property.SetValueConverter(DateTimeUtcConverter);
                }
                else if (property.ClrType == typeof(DateTime?))
                {
                    property.SetValueConverter(NullableDateTimeUtcConverter);
                }
            }
        }
    }

    private static DateTime EnsureUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
