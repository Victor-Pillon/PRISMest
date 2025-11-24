    #include "DevicePlatform.h"

    using namespace DevicePlatformNS;

    // -------- Implementação de filtros --------

    SimpleAverageFilter::SimpleAverageFilter(size_t windowSize)
        : _size(windowSize), _index(0), _count(0), _sum(0) {
        _buffer = new float[_size];
        for (size_t i = 0; i < _size; ++i) {
            _buffer[i] = 0.0f;
        }
    }

    SimpleAverageFilter::~SimpleAverageFilter() {
        delete[] _buffer;
    }

    float SimpleAverageFilter::update(float value) {
        _sum -= _buffer[_index];
        _buffer[_index] = value;
        _sum += value;
        _index = (_index + 1) % _size;
        if (_count < _size) {
            ++_count;
        }
        return _sum / _count;
    }

    RunningAverageFilter::RunningAverageFilter()
        : _count(0), _average(0.0f) {}

    float RunningAverageFilter::update(float value) {
        ++_count;
        _average += (value - _average) / _count;
        return _average;
    }

    ExponentialFilter::ExponentialFilter(float weight)
        : _weight(weight), _initialized(false), _value(0.0f) {}

    float ExponentialFilter::update(float input) {
        if (!_initialized) {
            _value = input;
            _initialized = true;
        } else {
            _value = _weight * input + (1.0f - _weight) * _value;
        }
        return _value;
    }

    MedianFilter::MedianFilter(size_t windowSize)
        : _size(windowSize), _index(0), _count(0) {
        _buffer = new float[_size];
        for (size_t i = 0; i < _size; ++i) {
            _buffer[i] = 0.0f;
        }
    }

    MedianFilter::~MedianFilter() {
        delete[] _buffer;
    }

    float MedianFilter::update(float value) {
        _buffer[_index] = value;
        _index = (_index + 1) % _size;
        if (_count < _size) {
            ++_count;
        }
        float temp[_size];
        for (size_t i = 0; i < _count; ++i) {
            temp[i] = _buffer[i];
        }
        for (size_t i = 1; i < _count; ++i) {
            float key = temp[i];
            int j = i - 1;
            while (j >= 0 && temp[j] > key) {
                temp[j + 1] = temp[j];
                j--;
            }
            temp[j + 1] = key;
        }
        return temp[_count / 2];
    }

    // Filtro passa-alta
    class HighPassFilter : public BaseFilter {
    public:
        explicit HighPassFilter(float alpha)
            : _alpha(alpha), _prevInput(0.0f), _prevOutput(0.0f) {}
        float update(float input) override {
            float output = _alpha * (_prevOutput + input - _prevInput);
            _prevInput = input;
            _prevOutput = output;
            return output;
        }
    private:
        float _alpha;
        float _prevInput;
        float _prevOutput;
    };

    // Filtro passa-baixa (equivalente ao exponencial)
    class LowPassFilter : public BaseFilter {
    public:
        explicit LowPassFilter(float weight)
            : _weight(weight), _initialized(false), _value(0.0f) {}
        float update(float input) override {
            if (!_initialized) {
                _value = input;
                _initialized = true;
            } else {
                _value = _weight * input + (1.0f - _weight) * _value;
            }
            return _value;
        }
    private:
        float _weight;
        bool  _initialized;
        float _value;
    };

    // Filtro passa-faixa
    class BandPassFilter : public BaseFilter {
    public:
        BandPassFilter(float alphaHigh, float weightLow)
            : _hp(alphaHigh), _lp(weightLow) {}
        float update(float input) override {
            float high = _hp.update(input);
            return _lp.update(high);
        }
    private:
        HighPassFilter _hp;
        LowPassFilter  _lp;
    };

    BaseFilter *DevicePlatformNS::createFilter(FilterType type,
                                            size_t windowSize,
                                            float weight,
                                            float alpha) {
        switch (type) {
            case FilterType::SIMPLE_AVERAGE:
                return new SimpleAverageFilter(windowSize);
            case FilterType::RUNNING_AVERAGE:
                return new RunningAverageFilter();
            case FilterType::EXPONENTIAL:
            case FilterType::LOW_PASS:
                return new LowPassFilter(weight);
            case FilterType::MEDIAN:
                return new MedianFilter(windowSize);
            case FilterType::HIGH_PASS:
                return new HighPassFilter(alpha);
            case FilterType::BAND_PASS:
                return new BandPassFilter(alpha, weight);
            case FilterType::NONE:
            default:
                return nullptr;
        }
    }

    // -------- DevicePlatform Implementation --------

    DevicePlatform::DevicePlatform(const char *deviceName, const char *serverBaseUrl)
        : _deviceName(deviceName),
        _serverBaseUrl(serverBaseUrl),
        _firmwareVersion(""),
        _deviceToken(""),
        _lastHeartbeat(0),
        _lastConfigFetch(0),
        _wifiReconnects(0),
        _lastSyncTimestamp(0) {}

    void DevicePlatform::setDeviceToken(const char *deviceToken) {
        _deviceToken = String(deviceToken);
        Serial.print("Device token configurado: ");
        Serial.println(_deviceToken);
    }

    void DevicePlatform::begin(const char *wifiSsid, const char *wifiPassword, const char *firmwareVersion) {
        _firmwareVersion = String(firmwareVersion);

        if (_deviceToken.isEmpty()) {
            Serial.println("ATENÇÃO: nenhum device token definido. "
                        "Chame setDeviceToken(\"SEU_TOKEN\") no setup().");
        }

        connectToWiFi(wifiSsid, wifiPassword);

        _lastHeartbeat   = millis();
        _lastConfigFetch = millis();

        // Faz uma sincronização inicial se já tiver token.
        if (!_deviceToken.isEmpty()) {
            fetchConfiguration(true);
        }
    }

    void DevicePlatform::connectToWiFi(const char *ssid, const char *password) {
        if (WiFi.status() == WL_CONNECTED) return;

        WiFi.mode(WIFI_STA);
        WiFi.begin(ssid, password);
        Serial.printf("Conectando à rede Wi-Fi '%s'...", ssid);

        unsigned long start = millis();
        while (WiFi.status() != WL_CONNECTED) {
            delay(500);
            Serial.print('.');
            if (millis() - start > 30000UL) {
                Serial.println("\nTempo limite de conexão Wi-Fi excedido, reiniciando tentativa...");
                WiFi.disconnect();
                WiFi.begin(ssid, password);
                start = millis();
                _wifiReconnects++;
            }
        }
        Serial.println();
        Serial.println("Wi-Fi conectado.");
        Serial.print("Endereço IP: "); Serial.println(WiFi.localIP());
    }

    void DevicePlatform::sendHeartbeat() {
        unsigned long now = millis();
        // Envia heartbeat a cada 5 minutos
        if (_deviceToken.isEmpty()) return;
        if (now - _lastHeartbeat < 300000UL) return;

        _lastHeartbeat = now;

        HTTPClient http;
        String url = _serverBaseUrl + String("/device-data/heartbeat");
        http.begin(url);
        http.addHeader("X-Device-Token", _deviceToken);

        // Seguindo o script bash: POST sem body específico
        int status = http.POST("");
        String resp;
        if (status > 0) {
            resp = http.getString();
        }
        http.end();

        Serial.printf("Status do POST de heartbeat: %d\n", status);
        if (status != 200) {
            Serial.print("Resposta do servidor: ");
            Serial.println(resp);
        }
    }

    void DevicePlatform::fetchConfiguration(bool force) {
        unsigned long now = millis();

        if (_deviceToken.isEmpty()) return;
        if (!force && (now - _lastConfigFetch < 300000UL)) return; // 5 min

        _lastConfigFetch = now;

        HTTPClient http;
        String url = _serverBaseUrl + String("/device-data/info");
        http.begin(url);
        http.addHeader("X-Device-Token", _deviceToken);

        int status = http.GET();
        String response;
        if (status > 0) {
            response = http.getString();
        }
        http.end();

        Serial.printf("Status da requisição de configuração (/device-data/info): %d\n", status);
        if (status != 200) {
            Serial.println("Falha ao obter info do dispositivo:");
            Serial.println(response);
            Serial.println(status);
            return;
        }

        StaticJsonDocument<2048> doc;
        DeserializationError err = deserializeJson(doc, response);
        if (err) {
            Serial.println("Falha ao analisar a resposta de configuração:");
            Serial.println(response);
            return;
        }

        // Limpa filtros antigos
        for (auto &pair : _filters) {
            delete pair.second;
        }
        _filters.clear();
        _sensorConfigs.clear();

        if (!doc.containsKey("sensors")) {
            Serial.println("Resposta não contém o array 'sensors'. Nenhuma configuração aplicada.");
            _lastSyncTimestamp = now;
            return;
        }

        JsonArray sensors = doc["sensors"].as<JsonArray>();

        for (JsonObject s : sensors) {
            String sensorName = s["name"] | String("");
            if (sensorName.isEmpty()) continue;

            SensorConfig cfg;
            cfg.sensorId           = s["id"]                    | -1;
            cfg.samplingIntervalMs = s["sampling_interval_ms"]  | 10000UL;

            String filtName = s["filter"] | String("None");
            filtName.toLowerCase();

            if (filtName == "simple average" || filtName == "simpleaverage") {
                cfg.filter = FilterType::SIMPLE_AVERAGE;
            } else if (filtName == "running average" || filtName == "runningaverage") {
                cfg.filter = FilterType::RUNNING_AVERAGE;
            } else if (filtName == "exponential") {
                cfg.filter = FilterType::EXPONENTIAL;
            } else if (filtName == "median") {
                cfg.filter = FilterType::MEDIAN;
            } else if (filtName == "low pass" || filtName == "lowpass") {
                cfg.filter = FilterType::LOW_PASS;
            } else if (filtName == "high pass" || filtName == "highpass") {
                cfg.filter = FilterType::HIGH_PASS;
            } else if (filtName == "band pass" || filtName == "bandpass") {
                cfg.filter = FilterType::BAND_PASS;
            } else {
                cfg.filter = FilterType::NONE;
            }

            cfg.weight     = s["weight"]      | cfg.weight;
            cfg.alpha      = s["alpha"]       | cfg.alpha;
            cfg.windowSize = s["window_size"] | cfg.windowSize;

            _sensorConfigs[sensorName] = cfg;

            if (cfg.filter != FilterType::NONE) {
                BaseFilter *f = createFilter(cfg.filter, cfg.windowSize, cfg.weight, cfg.alpha);
                if (f) {
                    _filters[sensorName] = f;
                }
            }

            Serial.print("Configuração atualizada para ");
            Serial.print(sensorName);
            Serial.print(" (ID ");
            Serial.print(cfg.sensorId);
            Serial.println(")");
        }

        _lastSyncTimestamp = now;
    }

    SensorConfig DevicePlatform::getSensorConfig(const String &sensorName) const {
        auto it = _sensorConfigs.find(sensorName);
        if (it != _sensorConfigs.end()) {
            return it->second;
        }
        SensorConfig cfg;
        cfg.samplingIntervalMs = 10000UL;
        cfg.filter     = FilterType::NONE;
        cfg.weight     = 0.2f;
        cfg.alpha      = 0.9f;
        cfg.windowSize = 5;
        cfg.sensorId   = -1;
        return cfg;
    }

    void DevicePlatform::handle() {
        if (WiFi.status() != WL_CONNECTED) {
            // Tenta reconectar usando as credenciais atuais da Wi-Fi
            connectToWiFi(WiFi.SSID().c_str(), WiFi.psk().c_str());
        }

        if (_deviceToken.isEmpty()) {
            // Sem token não há o que fazer além de manter Wi-Fi
            return;
        }

        sendHeartbeat();
        fetchConfiguration(false);
    }

    void DevicePlatform::sendSensorData(JsonDocument &sensorsDoc) {
        if (_deviceToken.isEmpty()) {
            Serial.println("Device token não configurado. Abortando envio de dados.");
            return;
        }

        // Para cada sensor no JsonDocument
        for (JsonPair kv : sensorsDoc.as<JsonObject>()) {
            String sensorName = kv.key().c_str();
            float value       = kv.value().as<float>();

            // Aplica filtro se existir
            auto fit = _filters.find(sensorName);
            if (fit != _filters.end() && fit->second) {
                value = fit->second->update(value);
            }

            // Pega configuração (principalmente o sensorId)
            SensorConfig cfg = getSensorConfig(sensorName);
            if (cfg.sensorId < 0) {
                Serial.print("Sensor '");
                Serial.print(sensorName);
                Serial.println("' não possui ID configurado no servidor. Ignorando envio.");
                continue;
            }

            // Monta payload { "sensorId": X, "value": Y }
            StaticJsonDocument<128> payloadDoc;
            payloadDoc["sensorId"] = cfg.sensorId;
            payloadDoc["value"]    = value;

            String payload;
            serializeJson(payloadDoc, payload);

            HTTPClient http;
            String url = _serverBaseUrl + String("/device-data/sensor-reading");
            http.begin(url);
            http.addHeader("Content-Type", "application/json");
            http.addHeader("X-Device-Token", _deviceToken);

            int status = http.POST(payload);
            String resp;
            if (status > 0) {
                resp = http.getString();
            }
            http.end();

            Serial.printf("Status do POST de dados para '%s' (ID %d): %d\n",
                        sensorName.c_str(), cfg.sensorId, status);
            if (status != 200) {
                Serial.print("Resposta: ");
                Serial.println(resp);
            }
        }
    }

    void DevicePlatform::attemptRegistration() {
        // Agora esta função serve para "forçar" uma sincronização de configuração,
        // equivalente ao que o script bash faz ao chamar /device-data/info.
        fetchConfiguration(true);
    }
