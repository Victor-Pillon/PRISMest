#!/bin/bash

# Prismest API - Device/Sensor Data Simulation Script
# This script simulates a device sending sensor telemetry data to the API

# Configuration
API_BASE_URL="http://localhost:5172/api"
USERNAME="admin"
PASSWORD="Admin@123"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored messages
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

# Function to get JWT token
get_token() {
    print_info "Authenticating as ${USERNAME}..."
    
    local response=$(curl -s -X POST "${API_BASE_URL}/Auth/login" \
        -H "Content-Type: application/json" \
        -d "{\"username\":\"${USERNAME}\",\"password\":\"${PASSWORD}\"}")
    
    local token=$(echo "$response" | grep -o '"token":"[^"]*"' | sed 's/"token":"\(.*\)"/\1/')
    
    if [ -z "$token" ] || [ "$token" == "null" ]; then
        print_error "Failed to authenticate"
        print_error "Response: $response"
        exit 1
    fi
    
    print_success "Authentication successful"
    echo "$token"
}

# Function to list available sensors
list_sensors() {
    local token=$1
    print_info "Fetching available sensors..."
    
    curl -s -X GET "${API_BASE_URL}/Sensors" \
        -H "Authorization: Bearer ${token}" \
        -H "Content-Type: application/json" | jq '.'
}

# Function to send sensor reading
send_sensor_reading() {
    local token=$1
    local sensor_id=$2
    local value=$3
    
    print_info "Sending reading ${value} to sensor ID ${sensor_id}..."
    
    local payload=$(cat <<EOF
{
  "value": ${value}
}
EOF
)
    
    local response=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/Sensors/${sensor_id}/reading" \
        -H "Authorization: Bearer ${token}" \
        -H "Content-Type: application/json" \
        -d "$payload")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        print_success "Reading sent successfully (HTTP $http_code)"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        print_error "Failed to send reading (HTTP $http_code)"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to simulate continuous sensor data
simulate_sensor_data() {
    local token=$1
    local sensor_id=$2
    local interval=${3:-5}
    local readings=${4:-10}
    
    print_info "Simulating sensor data for sensor ID ${sensor_id}"
    print_info "Interval: ${interval}s, Readings: ${readings}"
    echo ""
    
    local count=0
    while [ $count -lt $readings ]; do
        # Generate random temperature value between 20-30°C
        local value=$(awk -v min=20 -v max=30 'BEGIN{srand(); print min+rand()*(max-min)}')
        
        print_info "[$(date '+%H:%M:%S')] Reading #$((count+1))/${readings}"
        send_sensor_reading "$token" "$sensor_id" "$value"
        
        count=$((count+1))
        
        if [ $count -lt $readings ]; then
            echo ""
            sleep $interval
        fi
    done
    
    echo ""
    print_success "Completed ${readings} readings"
}

# Function to send device heartbeat
send_heartbeat() {
    local token=$1
    local device_id=$2
    
    print_info "Sending heartbeat for device ID ${device_id}..."
    
    local response=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/Devices/${device_id}/heartbeat" \
        -H "Authorization: Bearer ${token}" \
        -H "Content-Type: application/json")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        print_success "Heartbeat sent successfully"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        print_error "Failed to send heartbeat (HTTP $http_code)"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to simulate device with sensor
simulate_device_with_sensor() {
    local token=$1
    local device_id=$2
    local sensor_id=$3
    local duration=${4:-60}
    
    print_info "==================================="
    print_info "Simulating IoT Device"
    print_info "Device ID: ${device_id}"
    print_info "Sensor ID: ${sensor_id}"
    print_info "Duration: ${duration} seconds"
    print_info "==================================="
    echo ""
    
    local elapsed=0
    local reading_count=0
    
    while [ $elapsed -lt $duration ]; do
        # Send sensor reading every 5 seconds
        if [ $((elapsed % 5)) -eq 0 ]; then
            # Generate random sensor value
            local value=$(awk -v min=20 -v max=30 'BEGIN{srand(); print min+rand()*(max-min)}')
            printf "${BLUE}[%s]${NC} Reading #%d: %.2f\n" "$(date '+%H:%M:%S')" "$((reading_count+1))" "$value"
            
            local result=$(curl -s -X POST "${API_BASE_URL}/Sensors/${sensor_id}/reading" \
                -H "Authorization: Bearer ${token}" \
                -H "Content-Type: application/json" \
                -d "{\"value\": ${value}}")
            
            if echo "$result" | grep -q "sucesso"; then
                printf "  ${GREEN}✓${NC} Sent successfully\n"
            else
                printf "  ${RED}✗${NC} Failed: %s\n" "$(echo "$result" | jq -r '.message' 2>/dev/null || echo "$result")"
            fi
            
            reading_count=$((reading_count+1))
        fi
        
        # Send heartbeat every 30 seconds
        if [ $((elapsed % 30)) -eq 0 ] && [ $elapsed -gt 0 ]; then
            printf "${YELLOW}[%s]${NC} Sending heartbeat...\n" "$(date '+%H:%M:%S')"
            
            local hb_result=$(curl -s -X POST "${API_BASE_URL}/Devices/${device_id}/heartbeat" \
                -H "Authorization: Bearer ${token}" \
                -H "Content-Type: application/json")
            
            if echo "$hb_result" | grep -q "sucesso\|registrado"; then
                printf "  ${GREEN}✓${NC} Heartbeat OK\n"
            else
                printf "  ${YELLOW}⚠${NC} Heartbeat response: %s\n" "$(echo "$hb_result" | jq -r '.message' 2>/dev/null || echo "$hb_result")"
            fi
        fi
        
        sleep 1
        elapsed=$((elapsed+1))
    done
    
    echo ""
    print_success "Simulation completed!"
    print_info "Total readings sent: ${reading_count}"
}

# Function to list all devices
list_devices() {
    local token=$1
    print_info "Fetching all devices..."
    
    curl -s -X GET "${API_BASE_URL}/Devices" \
        -H "Authorization: Bearer ${token}" \
        -H "Content-Type: application/json" | jq '.'
}

# Main script
main() {
    echo ""
    print_info "========================================="
    print_info "Prismest IoT Device Simulator"
    print_info "Simulate sensor telemetry data"
    print_info "========================================="
    echo ""
    
    # Check if jq is installed
    if ! command -v jq &> /dev/null; then
        print_warning "jq is not installed. Output will be raw JSON."
        print_info "Install jq for better formatting: sudo apt-get install jq"
    fi
    
    # Get authentication token
    TOKEN=$(get_token)
    echo ""
    
    # Show menu
    echo ""
    print_info "What would you like to do?"
    echo "1) Send single sensor reading"
    echo "2) Simulate continuous sensor data (multiple readings)"
    echo "3) Simulate IoT device (sensor readings + heartbeats)"
    echo "4) Send device heartbeat"
    echo "5) List available sensors"
    echo "6) List all devices"
    echo "7) Exit"
    echo ""
    read -p "Enter your choice [1-7]: " choice
    
    case $choice in
        1)
            echo ""
            print_info "First, let's see available sensors:"
            list_sensors "$TOKEN"
            echo ""
            read -p "Enter sensor ID: " sensor_id
            read -p "Enter sensor value: " value
            echo ""
            send_sensor_reading "$TOKEN" "$sensor_id" "$value"
            ;;
        2)
            echo ""
            print_info "First, let's see available sensors:"
            list_sensors "$TOKEN"
            echo ""
            read -p "Enter sensor ID: " sensor_id
            read -p "Enter interval between readings (seconds) [default: 5]: " interval
            interval=${interval:-5}
            read -p "Enter number of readings [default: 10]: " readings
            readings=${readings:-10}
            echo ""
            simulate_sensor_data "$TOKEN" "$sensor_id" "$interval" "$readings"
            ;;
        3)
            echo ""
            print_info "First, let's see available devices:"
            list_devices "$TOKEN"
            echo ""
            read -p "Enter device ID (numeric): " device_id
            echo ""
            print_info "Now, let's see available sensors:"
            list_sensors "$TOKEN"
            echo ""
            read -p "Enter sensor ID: " sensor_id
            read -p "Enter simulation duration (seconds) [default: 60]: " duration
            duration=${duration:-60}
            echo ""
            simulate_device_with_sensor "$TOKEN" "$device_id" "$sensor_id" "$duration"
            ;;
        4)
            echo ""
            print_info "First, let's see available devices:"
            list_devices "$TOKEN"
            echo ""
            read -p "Enter device ID (numeric): " device_id
            echo ""
            send_heartbeat "$TOKEN" "$device_id"
            ;;
        5)
            echo ""
            list_sensors "$TOKEN"
            ;;
        6)
            echo ""
            list_devices "$TOKEN"
            ;;
        7)
            print_info "Exiting..."
            exit 0
            ;;
        *)
            print_error "Invalid choice"
            exit 1
            ;;
    esac
    
    echo ""
    print_success "Script completed!"
}

# Run main function
main
