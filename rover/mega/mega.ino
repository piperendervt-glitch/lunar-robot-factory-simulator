// Mega 2560 Rev3, USB Serial 115200 8N1. Keep the external pull-up on nEN
// during reset and boot. Do not enable the bench build with wheels on ground.
#include <Arduino.h>
#include <avr/wdt.h>
#include <util/atomic.h>
#include "Control.h"

#ifndef ROVER_MEGA_BENCH
#define ROVER_MEGA_BENCH 0
#endif
static_assert(ROVER_MEGA_BENCH == 0 || ROVER_MEGA_BENCH == 1, "Expected 0 or 1");
rover::Control<ROVER_MEGA_BENCH == 1> control;

constexpr uint8_t pwmL = 5, pwmR = 6, dirL = 7, dirR = 8;
constexpr uint8_t nFault = 9, permit = 10, nEnable = 11;
constexpr uint8_t encA[] = {2, 3, 18, 19}, encB[] = {22, 23, 24, 25};
volatile int32_t counts[4] = {};  // FL, FR, RL, RR
uint32_t sampled;

void frontLeft()  { counts[0] += digitalRead(encB[0]) ? 1 : -1; }
void frontRight() { counts[1] += digitalRead(encB[1]) ? 1 : -1; }
void rearLeft()   { counts[2] += digitalRead(encB[2]) ? 1 : -1; }
void rearRight()  { counts[3] += digitalRead(encB[3]) ? 1 : -1; }

void setup() {
  digitalWrite(nEnable, HIGH);
  pinMode(nEnable, OUTPUT);
  MCUSR &= ~_BV(WDRF);
  wdt_disable();
  pinMode(pwmL, OUTPUT);
  pinMode(pwmR, OUTPUT);
  pinMode(dirL, OUTPUT);
  pinMode(dirR, OUTPUT);
  analogWrite(pwmL, 0);
  analogWrite(pwmR, 0);
  pinMode(nFault, INPUT_PULLUP);
  pinMode(permit, INPUT_PULLUP);
  for (uint8_t i = 0; i < 4; ++i) {
    pinMode(encA[i], INPUT);
    pinMode(encB[i], INPUT);
  }
  attachInterrupt(digitalPinToInterrupt(encA[0]), frontLeft, RISING);
  attachInterrupt(digitalPinToInterrupt(encA[1]), frontRight, RISING);
  attachInterrupt(digitalPinToInterrupt(encA[2]), rearLeft, RISING);
  attachInterrupt(digitalPinToInterrupt(encA[3]), rearRight, RISING);
  Serial.begin(115200, SERIAL_8N1);
  sampled = micros();
  wdt_enable(WDTO_120MS);  // independent recovery if loop() stalls
}

void outputs() {
  static int16_t prevL = 0, prevR = 0;
  static bool wasArmed = false;
  bool armed = control.armed();
  if (armed == wasArmed && prevL == control.left && prevR == control.right) return;
  // Disable both sides before a direction change or any inhibit.
  if (!armed || (prevL < 0) != (control.left < 0) || (prevR < 0) != (control.right < 0))
    digitalWrite(nEnable, HIGH);
  digitalWrite(dirL, control.left < 0 ? HIGH : LOW);
  digitalWrite(dirR, control.right < 0 ? HIGH : LOW);
  analogWrite(pwmL, abs(control.left));
  analogWrite(pwmR, abs(control.right));
  if (armed) digitalWrite(nEnable, LOW);
  wasArmed = armed;
  prevL = control.left;
  prevR = control.right;
}

// Never wait for USB. A delayed report covers the actual sampling interval.
void telemetry() {
  static char tx[rover::reportCapacity];
  static size_t pos = 0, length = 0;
  if (pos == length && micros() - sampled >= rover::reportUs) {
    int32_t delta[4];
    uint32_t now;
    ATOMIC_BLOCK(ATOMIC_RESTORESTATE) {
      now = micros();
      for (uint8_t i = 0; i < 4; ++i) {
        delta[i] = counts[i];
        counts[i] = 0;
      }
    }
    length = rover::report(tx, control.ack, control.armed(), now - sampled, delta);
    sampled = now;
    pos = 0;
  }
  int room = Serial.availableForWrite();
  if (room > 0 && pos < length) {
    size_t n = length - pos;
    if (n > size_t(room)) n = size_t(room);
    pos += Serial.write((const uint8_t *)tx + pos, n);
  }
}

void loop() {
  // Consume at most one byte before checking local inputs again.
  int c = Serial.read();
  bool healthy = digitalRead(nFault) == HIGH;
  bool closed = digitalRead(permit) == LOW;
  control.cycle(micros(), healthy, closed, c);
  outputs();
  telemetry();
  wdt_reset();
}
