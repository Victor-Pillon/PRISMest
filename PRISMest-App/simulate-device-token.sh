#!/bin/bash

# Prismest API - Device Token Authentication Simulator
# This script simulates IoT devices using device token authentication

# Configuration
API_BASE_URL="http://localhost:5172/api"
DEVICE_TOKEN=""  # Will be provided or fetched

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
MAGENTA='\033[0;35m'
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

print_data() {
    echo -e "${CYAN}[DATA]${NC} $1"
}

# Function to send heartbeat
send_heartbeat() {
    local token=$1
    
    local response=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/device-data/heartbeat" \
        -H "X-Device-Token: ${token}" \
        -H "Content-Type: application/json")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        local timestamp=$(echo "$body" | jq -r '.timestamp' 2>/dev/null || echo "N/A")
        local status=$(echo "$body" | jq -r '.status' 2>/dev/null || echo "N/A")
        printf "  ${GREEN}✓${NC} Heartbeat OK (Status: ${status})\n"
        return 0
    else
        printf "  ${RED}✗${NC} Failed (HTTP $http_code)\n"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to send sensor reading
send_sensor_reading() {
    local token=$1
    local value=$2
    
    local payload=$(cat <<EOF
{
  "value": ${value}
}
EOF
)
    
    local response=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/device-data/sensor-reading" \
        -H "X-Device-Token: ${token}" \
        -H "Content-Type: application/json" \
        -d "$payload")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        local sensor_name=$(echo "$body" | jq -r '.sensorName' 2>/dev/null || echo "Sensor")
        local unit=$(echo "$body" | jq -r '.unit' 2>/dev/null || echo "")
        printf "  ${GREEN}✓${NC} Sent to ${sensor_name}: %.2f %s\n" "$value" "$unit"
        return 0
    else
        printf "  ${RED}✗${NC} Failed (HTTP $http_code)\n"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to update device status
update_status() {
    local token=$1
    local status=$2
    
    local payload=$(cat <<EOF
{
  "status": "${status}"
}
EOF
)
    
    local response=$(curl -s -w "\n%{http_code}" -X POST "${API_BASE_URL}/device-data/status" \
        -H "X-Device-Token: ${token}" \
        -H "Content-Type: application/json" \
        -d "$payload")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        print_success "Status updated to: ${status}"
        return 0
    else
        print_error "Failed to update status (HTTP $http_code)"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to get device info
get_device_info() {
    local token=$1
    
    print_info "Fetching device information..."
    
    local response=$(curl -s -w "\n%{http_code}" -X GET "${API_BASE_URL}/device-data/info" \
        -H "X-Device-Token: ${token}" \
        -H "Content-Type: application/json")
    
    local http_code=$(echo "$response" | tail -n1)
    local body=$(echo "$response" | sed '$d')
    
    if [ "$http_code" -eq 200 ]; then
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 0
    else
        print_error "Failed to get device info (HTTP $http_code)"
        echo "$body" | jq '.' 2>/dev/null || echo "$body"
        return 1
    fi
}

# Function to simulate temperature sensor
simulate_temperature_sensor() {
    local token=$1
    local duration=$2
    local min_temp=${3:-18.0}
    local max_temp=${4:-30.0}
    
    print_info "Simulating temperature sensor"
    print_info "Duration: ${duration}s | Range: ${min_temp}°C - ${max_temp}°C"
    echo ""
    
    # Set status to Online
    update_status "$token" "Online"
    echo ""
    
    local elapsed=0
    local reading_count=0
    local base_temp=$(awk -v min="$min_temp" -v max="$max_temp" 'BEGIN{srand(); print min+(max-min)/2}')
    
    while [ $elapsed -lt $duration ]; do
        # Send sensor reading every 5 seconds
        if [ $((elapsed % 5)) -eq 0 ]; then
            # Generate temperature with some variance
            local variance=$(awk 'BEGIN{srand(); print (rand()-0.5)*2}')
            local temp=$(awk -v base="$base_temp" -v var="$variance" -v min="$min_temp" -v max="$max_temp" \
                'BEGIN{
                    val = base + var
                    if (val < min) val = min
                    if (val > max) val = max
                    print val
                }')
            
            printf "${CYAN}[%s]${NC} Reading #%d: " "$(date '+%H:%M:%S')" "$((reading_count+1))"
            send_sensor_reading "$token" "$temp"
            
            reading_count=$((reading_count+1))
            
            # Drift base temperature slightly
            base_temp=$(awk -v base="$base_temp" -v min="$min_temp" -v max="$max_temp" \
                'BEGIN{
                    drift = (rand()-0.5)*0.3
                    val = base + drift
                    if (val < min) val = min
                    if (val > max) val = max
                    print val
                }')
        fi
        
        # Send heartbeat every 30 seconds
        if [ $((elapsed % 30)) -eq 0 ] && [ $elapsed -gt 0 ]; then
            printf "${YELLOW}[%s]${NC} Heartbeat:\n" "$(date '+%H:%M:%S')"
            send_heartbeat "$token"
        fi
        
        sleep 1
        elapsed=$((elapsed+1))
    done
    
    echo ""
    update_status "$token" "Offline"
    echo ""
    print_success "Simulation completed!"
    print_info "Total readings sent: ${reading_count}"
}

# Function to simulate vibration sensor
simulate_vibration_sensor() {
    local token=$1
    local duration=$2
    
    print_info "Simulating vibration sensor (Hz)"
    print_info "Duration: ${duration}s | Normal: 40-60 Hz"
    echo ""
    
    update_status "$token" "Online"
    echo ""
    
    local elapsed=0
    local reading_count=0
    local base_vibration=50.0
    
    while [ $elapsed -lt $duration ]; do
        if [ $((elapsed % 3)) -eq 0 ]; then
            # Occasionally spike to simulate anomaly
            if [ $((RANDOM % 20)) -eq 0 ]; then
                local vibration=$(awk 'BEGIN{srand(); print 70 + rand()*20}')
                printf "${CYAN}[%s]${NC} ${YELLOW}⚠ ANOMALY${NC} #%d: " "$(date '+%H:%M:%S')" "$((reading_count+1))"
            else
                local variance=$(awk 'BEGIN{srand(); print (rand()-0.5)*10}')
                local vibration=$(awk -v base="$base_vibration" -v var="$variance" \
                    'BEGIN{print base + var}')
                printf "${CYAN}[%s]${NC} Reading #%d: " "$(date '+%H:%M:%S')" "$((reading_count+1))"
            fi
            
            send_sensor_reading "$token" "$vibration"
            reading_count=$((reading_count+1))
        fi
        
        if [ $((elapsed % 30)) -eq 0 ] && [ $elapsed -gt 0 ]; then
            printf "${YELLOW}[%s]${NC} Heartbeat:\n" "$(date '+%H:%M:%S')"
            send_heartbeat "$token"
        fi
        
        sleep 1
        elapsed=$((elapsed+1))
    done
    
    echo ""
    update_status "$token" "Offline"
    echo ""
    print_success "Simulation completed!"
    print_info "Total readings sent: ${reading_count}"
}

# Function to simulate pressure sensor
simulate_pressure_sensor() {
    local token=$1
    local duration=$2
    
    print_info "Simulating pressure sensor (PSI)"
    print_info "Duration: ${duration}s | Range: 90-110 PSI"
    echo ""
    
    update_status "$token" "Online"
    echo ""
    
    local elapsed=0
    local reading_count=0
    local base_pressure=100.0
    
    while [ $elapsed -lt $duration ]; do
        if [ $((elapsed % 4)) -eq 0 ]; then
            local variance=$(awk 'BEGIN{srand(); print (rand()-0.5)*5}')
            local pressure=$(awk -v base="$base_pressure" -v var="$variance" \
                'BEGIN{val = base + var; if (val < 85) val = 85; if (val > 115) val = 115; print val}')
            
            printf "${CYAN}[%s]${NC} Reading #%d: " "$(date '+%H:%M:%S')" "$((reading_count+1))"
            send_sensor_reading "$token" "$pressure"
            
            reading_count=$((reading_count+1))
        fi
        
        if [ $((elapsed % 30)) -eq 0 ] && [ $elapsed -gt 0 ]; then
            printf "${YELLOW}[%s]${NC} Heartbeat:\n" "$(date '+%H:%M:%S')"
            send_heartbeat "$token"
        fi
        
        sleep 1
        elapsed=$((elapsed+1))
    done
    
    echo ""
    update_status "$token" "Offline"
    echo ""
    print_success "Simulation completed!"
    print_info "Total readings sent: ${reading_count}"
}

# Main script
main() {
    echo ""
    print_info "========================================="
    print_info "Prismest Device Token Simulator"
    print_info "Simulate IoT devices with token auth"
    print_info "========================================="
    echo ""
    
    # Check if jq is installed
    if ! command -v jq &> /dev/null; then
        print_warning "jq is not installed. Install for better formatting:"
        print_info "  sudo apt-get install jq"
        echo ""
    fi
    
    # Get device token
    if [ -z "$DEVICE_TOKEN" ]; then
        read -p "Enter device token: " DEVICE_TOKEN
        
        if [ -z "$DEVICE_TOKEN" ]; then
            print_error "Device token is required"
            exit 1
        fi
    fi
    
    echo ""
    print_info "Verifying device token..."
    if ! get_device_info "$DEVICE_TOKEN" > /dev/null 2>&1; then
        print_error "Invalid device token or device not found"
        exit 1
    fi
    print_success "Token verified!"
    
    # Show device info
    echo ""
    print_info "Device Information:"
    get_device_info "$DEVICE_TOKEN"
    
    # Show menu
    echo ""
    print_info "What would you like to simulate?"
    echo "1) Temperature sensor (continuous)"
    echo "2) Vibration sensor (with anomalies)"
    echo "3) Pressure sensor (continuous)"
    echo "4) Send single reading"
    echo "5) Send heartbeat only"
    echo "6) Update status"
    echo "7) View device info"
    echo "8) Exit"
    echo ""
    read -p "Enter your choice [1-8]: " choice
    
    case $choice in
        1)
            echo ""
            read -p "Duration (seconds) [default: 60]: " duration
            duration=${duration:-60}
            read -p "Min temperature [default: 18]: " min_temp
            min_temp=${min_temp:-18}
            read -p "Max temperature [default: 30]: " max_temp
            max_temp=${max_temp:-30}
            echo ""
            simulate_temperature_sensor "$DEVICE_TOKEN" "$duration" "$min_temp" "$max_temp"
            ;;
        2)
            echo ""
            read -p "Duration (seconds) [default: 60]: " duration
            duration=${duration:-60}
            echo ""
            simulate_vibration_sensor "$DEVICE_TOKEN" "$duration"
            ;;
        3)
            echo ""
            read -p "Duration (seconds) [default: 60]: " duration
            duration=${duration:-60}
            echo ""
            simulate_pressure_sensor "$DEVICE_TOKEN" "$duration"
            ;;
        4)
            echo ""
            read -p "Enter sensor value: " value
            echo ""
            print_info "Sending reading..."
            send_sensor_reading "$DEVICE_TOKEN" "$value"
            ;;
        5)
            echo ""
            print_info "Sending heartbeat..."
            send_heartbeat "$DEVICE_TOKEN"
            ;;
        6)
            echo ""
            echo "Available statuses: Online, Offline, Error, Maintenance"
            read -p "Enter status: " status
            echo ""
            update_status "$DEVICE_TOKEN" "$status"
            ;;
        7)
            echo ""
            get_device_info "$DEVICE_TOKEN"
            ;;
        8)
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
