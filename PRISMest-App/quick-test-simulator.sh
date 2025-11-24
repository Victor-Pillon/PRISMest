#!/bin/bash

# Quick test of the IoT simulator with Device Token Authentication
# This will send sensor readings using device token instead of user authentication

API_BASE_URL="http://localhost:5172/api"

# Device Token (get this from creating a device)
DEVICE_TOKEN=""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

echo -e "${BLUE}🚀 Quick IoT Device Token Simulator Test${NC}"
echo "========================================"
echo ""

# Check if token is provided
if [ -z "$DEVICE_TOKEN" ]; then
    echo -e "${YELLOW}⚠️  No device token configured!${NC}"
    echo ""
    echo "Please provide a device token:"
    echo "  1. Create a device via the web interface"
    echo "  2. Copy the token shown after creation"
    echo "  3. Either:"
    echo "     - Set DEVICE_TOKEN variable in this script, or"
    echo "     - Pass it as argument: $0 YOUR_TOKEN"
    echo ""
    
    if [ -n "$1" ]; then
        DEVICE_TOKEN="$1"
        echo -e "${GREEN}✅ Using token from argument${NC}"
    else
        read -p "Enter device token now (or Ctrl+C to exit): " DEVICE_TOKEN
        
        if [ -z "$DEVICE_TOKEN" ]; then
            echo -e "${RED}❌ No token provided. Exiting.${NC}"
            exit 1
        fi
    fi
fi

echo ""

# Verify device token
echo -e "${BLUE}� Verifying device token...${NC}"
device_info=$(curl -s -w "\n%{http_code}" -X GET "${API_BASE_URL}/device-data/info" \
    -H "X-Device-Token: ${DEVICE_TOKEN}")

http_code=$(echo "$device_info" | tail -n1)
body=$(echo "$device_info" | sed '$d')

if [ "$http_code" -ne 200 ]; then
    echo -e "${RED}❌ Invalid device token or device not found!${NC}"
    echo "Response: $body"
    exit 1
fi

echo -e "${GREEN}✅ Device verified!${NC}"

# Extract device info
device_name=$(echo "$body" | grep -o '"name":"[^"]*"' | sed 's/"name":"\(.*\)"/\1/')
device_id=$(echo "$body" | grep -o '"deviceId":"[^"]*"' | sed 's/"deviceId":"\(.*\)"/\1/')

# Extract sensor information (check if sensors array is present and has items)
sensors_json=$(echo "$body" | grep -o '"sensors":\[[^]]*\]')
sensor_count=$(echo "$sensors_json" | grep -o '"id":[0-9]*' | wc -l)

echo ""
echo -e "${CYAN}📱 Device Information:${NC}"
echo "   Name: ${device_name}"
echo "   ID: ${device_id}"
echo "   Sensors: ${sensor_count}"

if [ "$sensor_count" -eq 0 ]; then
    echo -e "   ${YELLOW}⚠️  No sensors associated!${NC}"
    echo ""
    echo "This device needs to be associated with at least one sensor to send readings."
    echo "Associate a sensor via the web interface and try again."
    exit 1
fi

# Extract ALL sensor IDs and names
sensor_ids=($(echo "$sensors_json" | grep -o '"id":[0-9]*' | grep -o '[0-9]*'))
sensor_names=($(echo "$sensors_json" | grep -o '"name":"[^"]*"' | sed 's/"name":"\(.*\)"/\1/'))

echo ""
echo -e "${CYAN}🎯 Associated Sensors:${NC}"
for i in "${!sensor_ids[@]}"; do
    echo "   $((i+1)). [ID: ${sensor_ids[$i]}] ${sensor_names[$i]}"
done

echo ""
echo -e "${BLUE}📡 Starting simulation...${NC}"
echo "   Duration: 30 seconds"
echo "   Reading interval: 5 seconds"
echo "   Heartbeat interval: 15 seconds"
echo "   Sensors: ${sensor_count}"
echo ""

elapsed=0
reading_count=0
heartbeat_count=0

while [ $elapsed -lt 1800 ]; do
    # Send reading every 5 seconds
    if [ $((elapsed % 1)) -eq 0 ]; then
        printf "${CYAN}[%s]${NC} 📊 Sending readings to ${sensor_count} sensor(s)...\n" "$(date '+%H:%M:%S')"
        
        # Send reading to EACH sensor
        for i in "${!sensor_ids[@]}"; do
            sensor_id=${sensor_ids[$i]}
            sensor_name=${sensor_names[$i]}
            
            # Random value between 20-30 (temperature simulation)
            value=$(awk -v min=20 -v max=30 'BEGIN{srand(); print min+rand()*(max-min)}')
            
            printf "   Sensor #%d [%s]: %.2f°C " "$((i+1))" "${sensor_name}" "$value"
            
            result=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/device-data/sensor-reading" \
                -H "X-Device-Token: ${DEVICE_TOKEN}" \
                -H "Content-Type: application/json" \
                -d "{\"sensorId\": ${sensor_id}, \"value\": ${value}}")
            
            http_code=$(echo "$result" | tail -n1)
            body=$(echo "$result" | sed '$d')
            
            if [ "$http_code" -eq 200 ]; then
                echo -e "${GREEN}✅${NC}"
            else
                echo -e "${RED}❌ (HTTP $http_code)${NC}"
                echo "      Response: $body"
            fi
            
            reading_count=$((reading_count+1))
        done
        echo ""
    fi
    
    # Send heartbeat every 15 seconds
    if [ $((elapsed % 15)) -eq 0 ] && [ $elapsed -gt 0 ]; then
        printf "${YELLOW}[%s]${NC} 💓 Sending heartbeat...\n" "$(date '+%H:%M:%S')"
        
        hb_result=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/device-data/heartbeat" \
            -H "X-Device-Token: ${DEVICE_TOKEN}")
        
        http_code=$(echo "$hb_result" | tail -n1)
        body=$(echo "$hb_result" | sed '$d')
        
        if [ "$http_code" -eq 200 ]; then
            echo -e "   ${GREEN}✅ Heartbeat OK${NC}"
            heartbeat_count=$((heartbeat_count+1))
        else
            echo -e "   ${RED}⚠️  Heartbeat failed (HTTP $http_code)${NC}"
            echo "   Response: $body"
        fi
    fi
    
    sleep 1
    elapsed=$((elapsed+1))
done

echo ""
echo -e "${GREEN}✅ Simulation completed!${NC}"
echo -e "${CYAN}📈 Statistics:${NC}"
echo "   • Sensor readings sent: ${reading_count}"
echo "   • Heartbeats sent: ${heartbeat_count}"
echo "   • Duration: 30 seconds"
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "   • Check the sensor's last value in the web interface"
echo "   • View device connection timestamp"
echo "   • Check device status (should be 'Online')"
echo ""
echo -e "${GREEN}🎉 Device token authentication working perfectly!${NC}"
