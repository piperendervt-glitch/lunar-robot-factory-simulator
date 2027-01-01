#pragma once
#include <stdint.h>
#include <stdio.h>

// Bench assumptions, not measured stopping times. Unsigned microsecond
// differences remain valid across the Mega's micros() wrap.
namespace rover {
constexpr uint32_t timeoutUs = 150000, stableUs = 20000, reportUs = 20000;
constexpr uint8_t maxPwm = 51;  // 20% of 255, proportional to the request
constexpr size_t reportCapacity = 80;

inline char hexDigit(uint8_t n) { return "0123456789ABCDEF"[n]; }
inline uint8_t checksum(const char *p, size_t n) {
  uint8_t x = 0;
  while (n--) x ^= uint8_t(*p++);
  return x;
}

// Only canonical decimal integers. No whitespace, fractions or extra fields.
inline bool number(const char *&p, char end, uint32_t limit, uint32_t &value) {
  if (*p < '0' || *p > '9' || (*p == '0' && p[1] != end)) return false;
  value = 0;
  do {
    uint8_t digit = *p++ - '0';
    if (value > (limit - digit) / 10) return false;
    value = value * 10 + digit;
  } while (*p >= '0' && *p <= '9');
  return *p++ == end;
}

inline bool power(const char *&p, char end, int16_t &value) {
  bool negative = *p == '-';
  if (negative) ++p;
  uint32_t n;
  if (!number(p, end, 1000, n) || (negative && !n)) return false;
  value = negative ? -int16_t(n) : int16_t(n);
  return true;
}

struct Order {
  uint32_t seq;
  int16_t left, right;
};

class Reader {
  char line[27];  // D,2147483647,-1000,-1000*FF without LF
  uint8_t used = 0;
  bool dropping = false;

  bool parse(uint8_t n, Order &o) {
    if (n < 10 || line[n-3] != '*') return false;
    uint8_t x = checksum(line, n-3);
    if (line[n-2] != hexDigit(x >> 4) || line[n-1] != hexDigit(x & 15)) return false;
    line[n-3] = '\0';
    const char *p = line;
    return *p++ == 'D' && *p++ == ',' && number(p, ',', 2147483647UL, o.seq)
        && o.seq && power(p, ',', o.left) && power(p, '\0', o.right);
  }

public:
  void discardPartial() { if (used) dropping = true; }

  // A bad line cannot be resynchronised in its middle.
  enum Result { pending, invalid, valid };
  Result read(int c, Order &o) {
    if (c < 0) return pending;
    if (c == '\n') {
      uint8_t n = used;
      used = 0;
      bool dropped = dropping;
      dropping = false;
      return !dropped && parse(n, o) ? valid : invalid;
    }
    if (dropping) return pending;
    if (c < 32 || c > 126 || used >= sizeof line) {
      dropping = true;
      return invalid;
    }
    line[used++] = char(c);
    return pending;
  }
};

// The sketch selects false unless explicitly built for the motor bench.
template<bool bench>
class Control {
  enum Phase { blocked, opening, opened, closing, waitingZero, enabled };
  Phase phase = blocked;
  Reader reader;
  bool live = false;
  uint32_t last = 0, since = 0;

  void lock() {
    phase = blocked;
    left = right = 0;
  }
  static int16_t pwm(int16_t request) {
    return int16_t(int32_t(request) * maxPwm / 1000);
  }
  bool canArm(bool healthy) const { return bench && healthy && live; }

public:
  uint32_t ack = 0;
  int16_t left = 0, right = 0;  // signed PWM counts
  bool armed() const { return phase == enabled; }

  // Call even with no bytes available. Check the deadline BEFORE accepting
  // another command so that a late packet cannot bridge a communications gap.
  void cycle(uint32_t now, bool healthy, bool closed, int c = -1) {
    if (live && now - last >= timeoutUs) {
      live = false;
      lock();
      reader.discardPartial();
    }
    Order o = {};
    Reader::Result result = reader.read(c, o);
    if (result == Reader::invalid || (result == Reader::valid && o.seq <= ack)) {
      live = false;
      lock();
      return;
    }
    if (result == Reader::valid) {
      live = true;
      ack = o.seq;
      last = now;
    }
    if (!canArm(healthy)) { lock(); return; }
    if (!closed) {
      left = right = 0;  // opening inhibits immediately, without debounce
      if (phase != opening && phase != opened) { phase = opening; since = now; }
      if (now - since >= stableUs) phase = opened;
      return;
    }
    if (phase == opening) phase = blocked;
    if (phase == opened) { phase = closing; since = now; }
    if (phase == closing && now - since >= stableUs) phase = waitingZero;
    if (result != Reader::valid) return;
    if (phase == waitingZero && !o.left && !o.right) phase = enabled;
    if (armed()) {
      left = pwm(o.left);
      right = pwm(o.right);
    }
  }
};

inline size_t report(char (&out)[reportCapacity], uint32_t ack, bool armed,
                     uint32_t dtUs, const int32_t counts[4]) {
  int n = snprintf(out, sizeof out, "R,%lu,%u,%lu,%ld,%ld,%ld,%ld",
    (unsigned long)ack, unsigned(armed), (unsigned long)dtUs,
    (long)counts[0], (long)counts[1], (long)counts[2], (long)counts[3]);
  if (n < 0 || size_t(n) + 5 > sizeof out) return 0;
  uint8_t x = checksum(out, n);
  out[n++] = '*';
  out[n++] = hexDigit(x >> 4);
  out[n++] = hexDigit(x & 15);
  out[n++] = '\n';
  out[n] = '\0';
  return size_t(n);
}
}  // namespace rover
