#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include "DHT.h"
#include "DevicePlatform.h"   // Nova biblioteca

using namespace DevicePlatformNS;

// ---------------------- CONFIGURAÇÕES GERAIS ----------------------

// Ajuste para o seu hardware
#define DHTPIN  4
#define DHTTYPE DHT22

DHT dht(DHTPIN, DHTTYPE);

// Mínimo recomendado pelo DHT22 entre leituras
const unsigned long DHT_MIN_INTERVAL_MS = 2000;

// Wi-Fi
const char *WIFI_SSID     = "Quarto";
const char *WIFI_PASSWORD = "lucycasa2";

// URL base da API (igual ao script bash)
const char *API_BASE_URL ="http://192.168.15.71:5172/api";  // ou http://<IP>:5172/api

// Device Token gerado na interface web
const char *DEVICE_TOKEN  = "536603863B478F0DB116DB5EA884344388D2B34E680FECBB04E9B86D4B9FCF9F";

// Nomes lógicos dos sensores (PRECISAM bater com o "name" dos sensores no backend)
const char *TEMP_SENSOR_NAME = "Sensor Test";  // Sensor 1 (Temperatura)
const char *HUM_SENSOR_NAME  = "Sensor 2";      // Sensor 2 (Umidade)

// Instância da plataforma
DevicePlatform platform("ESP32-DHT", API_BASE_URL);

// Controle de tempo das leituras
unsigned long lastReadMs          = 0;
// Intervalo padrão inicial (caso o servidor ainda não tenha respondido configuração)
unsigned long samplingIntervalMs  = 2000;

// --------------------------- SETUP ---------------------------

void setup() {
  Serial.begin(9600);
  while (!Serial) {
    // Em algumas placas (opcional)
  }

  Serial.println();
  Serial.println(F("=== DHT22 + DevicePlatform (Device Token) - (sem filtro) ==="));

  dht.begin();

  // Define o token do dispositivo (igual ao usado no script bash)
  platform.setDeviceToken(DEVICE_TOKEN);

  // Inicializa Wi-Fi e timers internos da plataforma
  platform.begin(WIFI_SSID, WIFI_PASSWORD, "1.0.0");

  // Tenta buscar imediatamente a configuração dos sensores via /device-data/info
  platform.attemptRegistration();

  lastReadMs = millis();
}

// ---------------------------- FUNÇÃO AUXILIAR ----------------------------

bool sendRawReading(int sensorId, float value) {
  if (sensorId < 0) {
    Serial.println(F("[Envio] sensorId inválido (< 0)."));
    return false;
  }

  StaticJsonDocument<128> payloadDoc;
  payloadDoc["sensorId"] = sensorId;
  payloadDoc["value"]    = value;

  String payload;
  serializeJson(payloadDoc, payload);

  HTTPClient http;
  String url = String(API_BASE_URL) + "/device-data/sensor-reading";
  http.begin(url);
  http.addHeader("Content-Type", "application/json");
  http.addHeader("X-Device-Token", DEVICE_TOKEN);

  int status = http.POST(payload);
  String resp;
  if (status > 0) {
    resp = http.getString();
  }
  http.end();

  Serial.printf("[Envio] sensorId=%d, valor=%.2f -> HTTP %d\n", sensorId, value, status);
  if (status != 200) {
    Serial.print(F("[Envio] Resposta: "));
    Serial.println(resp);
    return false;
  }
  return true;
}

// ---------------------------- LOOP ----------------------------

void loop() {
  unsigned long now = millis();

  // Deixa a plataforma cuidar de:
  // - reconexão Wi-Fi
  // - heartbeat (/device-data/heartbeat)
  // - sincronização periódica de configuração (/device-data/info)
  platform.handle();

  // Atualiza o intervalo de amostragem com base na configuração do servidor
  // (Se ainda não veio nada, getSensorConfig devolve defaults)
  SensorConfig tempCfg = platform.getSensorConfig(TEMP_SENSOR_NAME);
  SensorConfig humCfg  = platform.getSensorConfig(HUM_SENSOR_NAME);

  // Usa o menor intervalo entre os dois, garantindo o mínimo do DHT
  unsigned long cfgInterval = min(tempCfg.samplingIntervalMs, humCfg.samplingIntervalMs);
  if (cfgInterval == 0) {
    cfgInterval = samplingIntervalMs;  // fallback se vier 0
  }
  samplingIntervalMs = cfgInterval;

  // Respeita tanto o intervalo do DHT quanto o intervalo definido pelo servidor
  unsigned long minInterval = max(DHT_MIN_INTERVAL_MS, samplingIntervalMs);
  if (now - lastReadMs < minInterval) {
    return;
  }
  lastReadMs = now;

  // ------------ LEITURA DO DHT ------------

  float hum   = dht.readHumidity();
  float tempC = dht.readTemperature();  // Celsius

  if (isnan(hum) || isnan(tempC)) {
    Serial.println(F("[DHT] Falha ao ler o sensor!"));
    return;
  }

  // Opcional: índice de calor (apenas debug, não enviado)
  float hic = dht.computeHeatIndex(tempC, hum, false);

  // Pega IDs dos sensores a partir da config da DevicePlatform
  int tempId = tempCfg.sensorId;
  int humId  = humCfg.sensorId;

  if (tempId < 0 || humId < 0) {
    Serial.println(F("[Config] IDs dos sensores ainda não recebidos do servidor."));
    Serial.print(F("  TempId=")); Serial.print(tempId);
    Serial.print(F("  HumId="));  Serial.println(humId);
    return;
  }

  // ------------ ENVIO PARA O BACKEND (SEM FILTRO) ------------

  // Aqui NÃO usamos platform.sendSensorData().
  // Enviamos manualmente, valor bruto, igual ao script bash.

  sendRawReading(tempId, tempC); // Temperatura -> Sensor 1
  sendRawReading(humId, hum);   // Umidade     -> Sensor 2

  // ------------ LOG NO SERIAL ------------

  Serial.println(F("--------------------------------------------------"));
  Serial.print(F("Temp (bruta): "));
  Serial.print(tempC, 2);
  Serial.println(F(" °C"));

  Serial.print(F("Umid (bruta): "));
  Serial.print(hum, 2);
  Serial.println(F(" %"));

  Serial.print(F("Índice de calor (C): "));
  Serial.print(hic, 2);
  Serial.println(F(" °C"));

  Serial.print(F("Intervalo atual de amostragem (ms): "));
  Serial.println(samplingIntervalMs);
}
