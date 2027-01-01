// Host tests for the same C++11 control core used by the Mega sketch.
// g++ -std=c++11 -Wall -Wextra -Werror tests/rover-mega.cpp -o rover-mega
#ifdef NDEBUG
#error This test requires assertions
#endif
#include <cassert>
#include <string>
#include "../rover/mega/Control.h"

using std::string;
using Bench = rover::Control<true>;

static string frame(const string &body) {
  unsigned x = 0;
  for (char c : body) x ^= static_cast<unsigned char>(c);
  char tail[5];
  snprintf(tail, sizeof tail, "*%02X\n", x);
  return body + tail;
}

template<bool bench>
static void send(rover::Control<bench> &b, uint32_t now, bool closed,
                 const string &line, bool healthy = true) {
  for (unsigned char c : line) b.cycle(now, healthy, closed, c);
}

template<bool bench>
static void inhibited(const rover::Control<bench> &b) {
  assert(!b.armed() && b.left == 0 && b.right == 0);
}

template<bool bench>
static void arm(rover::Control<bench> &b, uint32_t now = 0) {
  send(b, now, false, "D,1,0,0*59\n");
  b.cycle(now + 20000, true, false);
  b.cycle(now + 21000, true, true);
  send(b, now + 41000, true, frame("D,2,0,0"));
  assert(b.ack == 2 && b.armed() == bench && !b.left && !b.right);
}

static void moving(Bench &b, uint32_t now = 0) {
  arm(b, now);
  send(b, now + 42000, true, "D,3,1000,-500*42\n");
  assert(b.armed() && b.left == 51 && b.right == -25 && b.ack == 3);
}

static void startup() {
  rover::Control<false> disabled;
  arm(disabled);
  send(disabled, 42000, true, frame("D,3,1000,1000"));
  inhibited(disabled);
  assert(disabled.ack == 3);

  Bench b;
  inhibited(b);
  send(b, 0, true, frame("D,1,0,0"));
  send(b, 1000, true, frame("D,2,1000,1000"));
  inhibited(b);  // closed since boot
  b.cycle(2000, true, false);
  b.cycle(21999, true, true);
  send(b, 50000, true, frame("D,3,0,0"));
  inhibited(b);  // opening was too short
  b.cycle(51000, true, false);
  b.cycle(71000, true, false);
  b.cycle(72000, true, true);
  send(b, 91999, true, frame("D,4,0,0"));
  b.cycle(92000, true, true);
  inhibited(b);  // a new zero is required after the close settles
  send(b, 94000, true, frame("D,5,0,1"));
  inhibited(b);  // nonzero request even though it would round to zero PWM
  send(b, 95000, true, frame("D,6,0,0"));
  assert(b.armed());
  send(b, 96000, true, "D,2147483647,-1000,-1000*62\n");
  assert(b.ack == 2147483647 && b.left == -51 && b.right == -51);
  send(b, 97000, true, frame("D,1,100,100"));
  inhibited(b);
}

static void stops() {
  // Local switch, fault, timeout and an arriving order exactly at timeout.
  for (int kind = 0; kind < 4; ++kind) {
    Bench b;
    moving(b);
    b.cycle(191999, true, true);
    assert(b.armed());
    if (kind == 0) b.cycle(191999, true, false);
    if (kind == 1) b.cycle(191999, false, true);
    if (kind == 2) b.cycle(192000, true, true);
    if (kind == 3) send(b, 192000, true, frame("D,4,1000,1000"));
    inhibited(b);
    send(b, 193000, true, frame("D,5,0,0"));
    send(b, 194000, true, frame("D,6,1000,1000"));
    inhibited(b);
    b.cycle(195000, true, false);
    b.cycle(215000, true, false);
    b.cycle(216000, true, true);
    send(b, 236000, true, frame("D,7,0,0"));
    assert(b.armed() && b.ack == 7);
  }
  Bench b;
  uint32_t t = UINT32_MAX - 50000;
  moving(b, t);
  b.cycle(t + 191999, true, true);
  assert(b.armed());
  b.cycle(t + 192000, true, true);
  inhibited(b);  // micros() rollover
}

static void corruption() {
  const string bad[] = {
    "", "D,4,1,0*00", "D,4,1,0", "D,4,1,0*GG", "D,4,0,0*5c", "D,4,0,0*5C\r",
    "D,4,1000,1000*11" + string(100, 'x'), string("D,4,\0,0", 7),
  };
  const string bodies[] = {
    "D,3,1,1", "D,2,0,0", "D,0,0,0", "D,2147483648,0,0", "D,4294967300,0,0",
    "D,04,0,0", "D,4,-1001,0", "D,4,0,1001", "D,4,-0,0", "D,4,0,1.0",
    "D,4,0,1,0", "D,4,0", "D,4,0,", "D,4,0, 1", "X,4,0,0"
  };
  auto check = [](const string &wire) {
    Bench b;
    moving(b);
    send(b, 50000, true, wire);
    inhibited(b);
    assert(b.ack == 3);
    send(b, 60000, true, frame("D,5,0,0"));
    send(b, 70000, true, frame("D,6,1000,1000"));
    inhibited(b);
    assert(b.ack == 6);
  };
  for (const auto &line : bad) check(line + "\n");
  for (const auto &body : bodies) check(frame(body));
  Bench b;
  moving(b);
  auto line = frame("D,4,1000,1000");
  send(b, 191999, true, line.substr(0, 6));
  send(b, 192000, true, line.substr(6));
  inhibited(b);
  assert(b.ack == 3);  // partial packets cannot span the deadline
}

static void telemetry() {
  char out[rover::reportCapacity];
  const int32_t counts[4] = {17, -5, 0, 121};
  assert(rover::report(out, 3, true, 20000, counts) == 27);
  assert(string(out) == "R,3,1,20000,17,-5,0,121*52\n");
  const int32_t worst[4] = {INT32_MIN, INT32_MIN, INT32_MIN, INT32_MIN};
  assert(rover::report(out, INT32_MAX, true, UINT32_MAX, worst) == 77);
  assert(string(out) == "R,2147483647,1,4294967295,-2147483648,-2147483648,-2147483648,-2147483648*48\n");
}

int main() {
  startup();
  stops();
  corruption();
  telemetry();
  puts("Mega bench interlock, link faults, PWM and telemetry passed");
}
