using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace PrismestServer.Migrations
{
    /// <inheritdoc />
    public partial class DeviceMultipleSensors : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Devices_Sensors_SensorId",
                table: "Devices");

            migrationBuilder.DropIndex(
                name: "IX_Devices_SensorId",
                table: "Devices");

            migrationBuilder.DropColumn(
                name: "SensorId",
                table: "Devices");

            migrationBuilder.AddColumn<int>(
                name: "DeviceId",
                table: "Sensors",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Sensors_DeviceId",
                table: "Sensors",
                column: "DeviceId");

            migrationBuilder.AddForeignKey(
                name: "FK_Sensors_Devices_DeviceId",
                table: "Sensors",
                column: "DeviceId",
                principalTable: "Devices",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_Sensors_Devices_DeviceId",
                table: "Sensors");

            migrationBuilder.DropIndex(
                name: "IX_Sensors_DeviceId",
                table: "Sensors");

            migrationBuilder.DropColumn(
                name: "DeviceId",
                table: "Sensors");

            migrationBuilder.AddColumn<int>(
                name: "SensorId",
                table: "Devices",
                type: "INTEGER",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_Devices_SensorId",
                table: "Devices",
                column: "SensorId");

            migrationBuilder.AddForeignKey(
                name: "FK_Devices_Sensors_SensorId",
                table: "Devices",
                column: "SensorId",
                principalTable: "Sensors",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }
    }
}
