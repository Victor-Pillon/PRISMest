#pragma once

#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>

// Use std::map to store sensor configurations and filter instances.
#include <map>

namespace DevicePlatformNS {

// Enumeração dos tipos de filtro suportados pela biblioteca.
enum class FilterType {
    NONE,             // sem filtragem
    SIMPLE_AVERAGE,   // média simples (janela fixa)
    RUNNING_AVERAGE,  // média acumulativa (sem janela fixa)
    EXPONENTIAL,      // suavização exponencial (equivale ao passa-baixa)
    MEDIAN,           // filtro mediano
    LOW_PASS,         // sinônimo explícito para exponencial/passa-baixa
    HIGH_PASS,        // filtro passa-alta
    BAND_PASS         // filtro passa-faixa
};

/**
 * Classe base abstrata para todos os filtros. Cada filtro deve
 * implementar o método update(valor) e retornar o valor filtrado.
 */
class BaseFilter {
public:
    virtual ~BaseFilter() {}
    virtual float update(float value) = 0;
};

/**
 * Simple moving average over a fixed window of N samples.
 */
class SimpleAverageFilter : public BaseFilter {
public:
    explicit SimpleAverageFilter(size_t windowSize);
    ~SimpleAverageFilter();
    float update(float value) override;
private:
    size_t _size;
    size_t _index;
    size_t _count;
    float *_buffer;
    float _sum;
};

/**
 * Running average (cumulative moving average).
 */
class RunningAverageFilter : public BaseFilter {
public:
    RunningAverageFilter();
    float update(float value) override;
private:
    unsigned long _count;
    float _average;
};

/**
 * Exponential smoothing filter (first order low-pass).
 */
class ExponentialFilter : public BaseFilter {
public:
    explicit ExponentialFilter(float weight);
    float update(float value) override;
private:
    float _weight;
    bool  _initialized;
    float _value;
};

/**
 * Median filter over a fixed window of N samples.
 */
class MedianFilter : public BaseFilter {
public:
    explicit MedianFilter(size_t windowSize);
    ~MedianFilter();
    float update(float value) override;
private:
    size_t _size;
    size_t _index;
    size_t _count;
    float *_buffer;
};

/**
 * Função auxiliar para criar um filtro a partir de um FilterType.
 */
BaseFilter *createFilter(FilterType type,
                         size_t windowSize = 5,
                         float weight = 0.2f,
                         float alpha = 0.9f);

/**
 * Estrutura de configuração para um sensor individual.
 */
struct SensorConfig {
    unsigned long samplingIntervalMs; // intervalo de leitura em ms
    FilterType    filter;            // tipo de filtro selecionado
    float         weight  = 0.2f;    // peso para filtros exponenciais/passa-baixa
    float         alpha   = 0.9f;    // coeficiente para filtros passa-alta
    size_t        windowSize = 5;    // tamanho da janela para média/mediana
    int           sensorId   = -1;   // ID numérico do sensor no backend
};

/**
 * A classe DevicePlatform encapsula a comunicação com o backend
 * usando autenticação por device token (header X-Device-Token) e os
 * endpoints /device-data/info, /device-data/heartbeat e
 * /device-data/sensor-reading.
 */
class DevicePlatform {
public:
    /**
     * @param deviceName    Nome legível do dispositivo (apenas para logs).
     * @param serverBaseUrl Base URL da API (ex.: "http://192.168.0.10:5172/api").
     */
    DevicePlatform(const char *deviceName, const char *serverBaseUrl);

    /**
     * Define o token do dispositivo fornecido pela interface web.
     * Deve ser chamado no setup() ANTES ou logo após begin().
     */
    void setDeviceToken(const char *deviceToken);

    /**
     * Inicializa a plataforma: conecta ao Wi-Fi e inicializa timers.
     */
    void begin(const char *wifiSsid, const char *wifiPassword, const char *firmwareVersion);

    /**
     * Tarefas periódicas: manter Wi-Fi, enviar heartbeat e buscar
     * configuração de tempos em tempos.
     */
    void handle();

    /**
     * Envia leituras de sensores para o backend. O JsonDocument deve
     * conter pares nome/valor (ex.: "Temp": 23.4). A biblioteca
     * resolve o ID do sensor (via configuração obtida em /device-data/info),
     * aplica o filtro configurado e faz POST /device-data/sensor-reading
     * para cada sensor.
     */
    void sendSensorData(JsonDocument &sensorsDoc);

    /**
     * Recupera a configuração atual de um sensor pelo nome.
     */
    SensorConfig getSensorConfig(const String &sensorName) const;

    /**
     * Força uma sincronização imediata das configurações chamando
     * /device-data/info, independente do intervalo mínimo.
     */
    void attemptRegistration(); // agora significa "forçar sync/config"

private:
    // Helper methods
    void connectToWiFi(const char *ssid, const char *password);
    void sendHeartbeat();
    void fetchConfiguration(bool force = false);

    // Internal state
    String _deviceName;
    String _serverBaseUrl;
    String _firmwareVersion;
    String _deviceToken;          // token que vem da web

    unsigned long _lastHeartbeat;
    unsigned long _lastConfigFetch;
    int           _wifiReconnects;
    unsigned long _lastSyncTimestamp;

    // Configuração por sensor (chave = nome)
    std::map<String, SensorConfig> _sensorConfigs;
    // Filtros por sensor (chave = nome)
    std::map<String, BaseFilter *> _filters;
};

} // namespace DevicePlatformNS
