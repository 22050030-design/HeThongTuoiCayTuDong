/*************************************************************
  Hệ thống Tưới cây tự động - ESP32 + Blynk IoT
  (Mở rộng cho Web Dashboard: điều khiển + chỉnh ngưỡng từ web)

  Datastream trên blynk.cloud:
    V0  : Soil Moisture  (Double) -> độ ẩm đất (%)
    V1  : Temperature    (Double) -> nhiệt độ (°C)
    V2  : Air Humidity   (Double) -> độ ẩm không khí (%)
    V3  : Rain           (Int)    -> 0 = Khô, 1 = Mưa
    V4  : Pump State     (Int)    -> trạng thái bơm (output)
    V5  : Mode           (Int)    -> 0 = AUTO, 1 = MANUAL
    V6  : Command Water  (Int)    -> lệnh bơm tay khi MANUAL
    V7  : Light          (Int)    -> 0 = Sáng, 1 = Tối
    V8  : Min Soil       (Int)    -> ngưỡng bắt đầu tưới (web set)
    V9  : Max Soil       (Int)    -> ngưỡng dừng tưới (web set)
    V10 : Night Water    (Int)    -> 0/1 cho phép tưới ban đêm
    V11 : Pump Time      (Int)    -> tổng thời gian bơm (giây)
    V12 : Cycles         (Int)    -> số chu kỳ bơm
*************************************************************/

#define BLYNK_TEMPLATE_ID   "TMPL6-5Bsscw0"
#define BLYNK_TEMPLATE_NAME "tuoicaytudong"
#define BLYNK_AUTH_TOKEN    "Mn-34B7mWGxaNz_Yiu_71Cc5j-G1a78T"

// Bỏ comment nếu muốn xem log debug của Blynk trên Serial
// #define BLYNK_PRINT Serial

#include <Arduino.h>
#include <WiFi.h>
#include <Wire.h>
#include <LiquidCrystal_I2C.h>
#include <DHT.h>
#include <Preferences.h>
#include <BlynkSimpleEsp32.h>
#include <Blynk/BlynkTimer.h>

// ================== ĐỊNH NGHĨA CHÂN ==================
#define DHTPIN    14   // Cảm biến nhiệt độ/độ ẩm DHT11
#define DHTTYPE   DHT11
#define SOIL_PIN  32   // Cảm biến độ ẩm đất (ADC)
#define RAIN_PIN  33   // Cảm biến mưa (ADC)
#define LIGHT_PIN 27   // Cảm biến quang LDR (digital)
#define RELAY_PIN 26   // Rơ-le bơm nước
#define LED_PIN   2    // LED trạng thái kết nối
#define LCD_SDA   21   // I2C SDA của LCD
#define LCD_SCL   22   // I2C SCL của LCD
#define LCD_ADDR  0x27 // Địa chỉ I2C LCD (nếu không hiển thị thử 0x3F)

// ================== WI-FI ==================
const char ssid[] = "OPPO A60";
const char pass[] = "33333333";

// ================== BIẾN TOÀN CỤC ==================
DHT dht(DHTPIN, DHTTYPE);
Preferences prefs;
LiquidCrystal_I2C lcd(LCD_ADDR, 16, 2);
BlynkTimer timer;

// Giá trị cảm biến
float temp = 0, hum = 0;
int soil = 0;         // 0-100%
int rain = 0;         // 1 = có mưa, 0 = khô
int light = 0;        // 1 = tối, 0 = sáng

// Cấu hình hệ thống (được phép chỉnh từ Web qua V8/V9/V10)
int minSoil = 40;     // Ngưỡng độ ẩm đất tối thiểu -> bắt đầu tưới
int maxSoil = 70;     // Ngưỡng độ ẩm đất tối đa -> ngừng tưới
bool nightWater = true; // Cho phép tưới ban đêm

// Trạng thái hệ thống
bool manualMode = false;
bool pumpState = false;
bool blynkConnected = false;
unsigned long pumpTime = 0;  // Tổng thời gian bơm đã chạy (ms)
unsigned long cycles = 0;    // Số lần bật bơm
unsigned long lastPumpOn = 0; // Thời điểm bơm bật gần nhất (để tính runtime)
unsigned long lastSave = 0;   // Lần lưu flash gần nhất
int lcdScreen = 0;            // Màn hình LCD đang hiển thị
unsigned long lastLcdUpdate = 0; // Lần cập nhật LCD gần nhất

// ================== HÀM HỖ TRỢ ==================
void saveStats() {
  prefs.putBool("manual", manualMode);
  prefs.putULong("pumpTime", pumpTime);
  prefs.putULong("cycles", cycles);
}

void saveSettings() {
  prefs.putInt("minSoil", minSoil);
  prefs.putInt("maxSoil", maxSoil);
  prefs.putBool("night", nightWater);
}

void applyPump() {
  digitalWrite(RELAY_PIN, pumpState ? HIGH : LOW);
}

// ================== XỬ LÝ LỆNH TỪ DASHBOARD / WEB ==================

// V5: Đổi chế độ AUTO / MANUAL
BLYNK_WRITE(V5) {
  manualMode = param.asInt() != 0;
  prefs.putBool("manual", manualMode);
  if (!manualMode) {
    // Quay về tự động: bơm sẽ do logic tự động điều khiển
    pumpState = false;
    applyPump();
  }
  Blynk.virtualWrite(V4, pumpState);
  Serial.printf("Mode: %s\n", manualMode ? "MANUAL" : "AUTO");
}

// V6: Điều khiển bơm thủ công (chỉ có tác dụng khi MANUAL)
BLYNK_WRITE(V6) {
  if (manualMode) {
    pumpState = param.asInt() != 0;
    if (pumpState) {
      cycles++;
      lastPumpOn = millis();
    }
    applyPump();
  }
  Blynk.virtualWrite(V4, pumpState);
  Serial.printf("Pump: %s\n", pumpState ? "ON" : "OFF");
}

// V8: Ngưỡng bắt đầu tưới (min)
BLYNK_WRITE(V8) {
  minSoil = constrain(param.asInt(), 0, 100);
  saveSettings();
  Blynk.virtualWrite(V8, minSoil);
  Serial.printf("MinSoil: %d%%\n", minSoil);
}

// V9: Ngưỡng dừng tưới (max)
BLYNK_WRITE(V9) {
  maxSoil = constrain(param.asInt(), 0, 100);
  saveSettings();
  Blynk.virtualWrite(V9, maxSoil);
  Serial.printf("MaxSoil: %d%%\n", maxSoil);
}

// V10: Cho phép tưới ban đêm
BLYNK_WRITE(V10) {
  nightWater = param.asInt() != 0;
  saveSettings();
  Blynk.virtualWrite(V10, nightWater);
  Serial.printf("NightWater: %s\n", nightWater ? "ON" : "OFF");
}

/* Hàm chạy khi Blynk kết nối thành công */
BLYNK_CONNECTED() {
  blynkConnected = true;
  Serial.println("Blynk connected!");
  // Gửi cấu hình hiện tại lên cloud để đồng bộ widget/web
  Blynk.virtualWrite(V8, minSoil);
  Blynk.virtualWrite(V9, maxSoil);
  Blynk.virtualWrite(V10, nightWater);
  Blynk.virtualWrite(V11, pumpTime / 1000UL);
  Blynk.virtualWrite(V12, cycles);
  // Đồng bộ giá trị widget từ cloud -> ESP32 (gây ra các BLYNK_WRITE tương ứng)
  Blynk.syncAll();
  publishData();
}

/* Hàm chạy khi Blynk mất kết nối */
BLYNK_DISCONNECTED() {
  blynkConnected = false;
  Serial.println("Blynk disconnected!");
}

// ================== CÁC TÁC VỤ ĐỊNH KỲ ==================

// Đọc dữ liệu cảm biến mỗi 2 giây
void readSensors() {
  temp = dht.readTemperature();
  hum = dht.readHumidity();

  int soilRaw = 0;
  for (int i = 0; i < 3; i++) {
    soilRaw += analogRead(SOIL_PIN);
    delay(5);
  }
  soilRaw /= 3;
  soil = constrain(map(soilRaw, 3600, 3000, 0, 100), 0, 100);

  rain = (analogRead(RAIN_PIN) > 2000) ? 1 : 0;
  light = digitalRead(LIGHT_PIN);
}

// Logic điều khiển bơm tự động mỗi 1 giây
void controlPump() {
  if (manualMode) {
    return; // Chế độ thủ công: bơm do dashboard điều khiển
  }
// Bắt đầu tưới: độ ẩm thấp, không mưa, và (đủ ánh sáng hoặc cho phép tưới đêm)
  if (soil < minSoil && rain == 0 && (nightWater || light == 0)) {
    if (!pumpState) {
      pumpState = true;
      lastPumpOn = millis();
      cycles++;
      applyPump();
    }
  }
  // Ngừng tưới: đủ độ ẩm hoặc trời mưa
  else if (soil >= maxSoil || rain == 1) {
    if (pumpState) {
      pumpState = false;
      applyPump();
    }
  }

  // Cộng dồn thời gian bơm chạy
  if (pumpState) {
    pumpTime += 1000;
  }

  // LED báo trạng thái kết nối
  digitalWrite(LED_PIN, blynkConnected ? HIGH : LOW);

  // Lưu thống kê vào flash mỗi 60 giây
  if (millis() - lastSave >= 60000) {
    lastSave = millis();
    saveStats();
    Serial.println("Stats saved.");
  }
}

// Gửi dữ liệu lên Blynk mỗi 3 giây
void publishData() {
  Blynk.virtualWrite(V0, soil);
  Blynk.virtualWrite(V1, temp);
  Blynk.virtualWrite(V2, hum);
  Blynk.virtualWrite(V3, rain);
  Blynk.virtualWrite(V4, pumpState);
  Blynk.virtualWrite(V5, manualMode);
  Blynk.virtualWrite(V7, light);
  Blynk.virtualWrite(V11, pumpTime / 1000UL);
  Blynk.virtualWrite(V12, cycles);
}

// Cập nhật LCD 16x2, xoay vòng 2 màn hình mỗi 2 giây
void updateLCD() {
  if (millis() - lastLcdUpdate < 2000) {
    return;
  }
  lastLcdUpdate = millis();
  lcdScreen = !lcdScreen;
  lcd.clear();

  if (lcdScreen == 0) {
    // Màn 1: nhiệt độ + độ ẩm / độ ẩm đất + mưa
    lcd.setCursor(0, 0);
    lcd.printf("T:%.1fC H:%.0f%%", temp, hum);
    lcd.setCursor(0, 1);
    lcd.printf("Soil:%3d%% %s", soil, rain ? "Mua" : "Kho");
  } else {
    // Màn 2: bơm + chế độ / ánh sáng
    lcd.setCursor(0, 0);
    lcd.printf("Pump:%s", pumpState ? "ON " : "OFF");
    lcd.setCursor(11, 0);
    lcd.printf("%s", light ? "Toi" : "Sang");
    lcd.setCursor(0, 1);
    lcd.printf("Mode:%s", manualMode ? "MANUAL" : "AUTO");
  }
}

// ================== SETUP & LOOP ==================
void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("=== SMART IRRIGATION (Blynk + Web) ===");

  pinMode(RELAY_PIN, OUTPUT);
  pinMode(LED_PIN, OUTPUT);
  digitalWrite(RELAY_PIN, LOW);
  digitalWrite(LED_PIN, LOW);
  dht.begin();

  // Khởi tạo LCD 16x2 I2C
  Wire.begin(LCD_SDA, LCD_SCL);
  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("Smart Irrigation");
  lcd.setCursor(0, 1);
  lcd.print("Connecting...");

  // Khôi phục cấu hình từ flash (giữ namespace mở để ghi lại khi cần)
  prefs.begin("sys", false);
  manualMode = prefs.getBool("manual", false);
  pumpTime = prefs.getULong("pumpTime", 0);
  cycles = prefs.getULong("cycles", 0);
  minSoil = prefs.getInt("minSoil", 40);
  maxSoil = prefs.getInt("maxSoil", 70);
  nightWater = prefs.getBool("night", true);

  // Khởi tạo thư viện Blynk (kết nối Wi-Fi + server Blynk Cloud)
  Blynk.begin(BLYNK_AUTH_TOKEN, ssid, pass);

  // Đăng ký các tác vụ định kỳ
  timer.setInterval(1000L, controlPump);
  timer.setInterval(1000L, updateLCD);
  timer.setInterval(2000L, readSensors);
  timer.setInterval(3000L, publishData);

  Serial.printf("System ready. Mode: %s | Min:%d Max:%d Night:%s\n",
                manualMode ? "MANUAL" : "AUTO", minSoil, maxSoil,
                nightWater ? "ON" : "OFF");
}

void loop() {
  Blynk.run();
  timer.run();
}
