/- Run with lean --run rover/Failsafe.lean. No external libraries.
   Inputs are classified by the onboard program. In particular, zero means
   both outputs have already been commanded to zero, not that the wheels
   are stationary. The time constants are the assumptions in docs/rover91.md. -/

namespace Rover

inductive State where
  | idle | ready | run | stopped
  deriving DecidableEq, Repr

inductive Event where
  | tick | stop | off | neutral | drive | start | keep | cancel | finish
  deriving DecidableEq, Repr

def transition (s : State) (e : Event) (expired zero : Bool) : State :=
  match e with
  | .stop => .stopped
  | .off => .idle
  | _ =>
    match s with
    | .idle | .stopped => if e = .neutral ∧ zero then .ready else s
    | .ready => if expired then .stopped else if e = .start then .run else .ready
    | .run => if expired then .stopped else
                if e = .keep ∨ e = .tick then .run else .ready

def locked (s : State) : Prop := s = .idle ∨ s = .stopped

theorem stopWins (s : State) (expired zero : Bool) :
    transition s .stop expired zero = .stopped := by rfl

theorem offLocks (s : State) (expired zero : Bool) :
    transition s .off expired zero = .idle := by rfl

def quietMs : Nat := 400
def overdue (silentMs : Nat) : Bool := decide (silentMs ≥ quietMs)

-- Checked on a tick and on receipt, including a new order at the deadline.
theorem lostLink (s : State) (e : Event) (zero : Bool) (silentMs : Nat)
    (active : s = .ready ∨ s = .run) (late : silentMs ≥ 400) :
    transition s e (overdue silentMs) zero =
      (if e = .off then .idle else .stopped) := by
  have expired : overdue silentMs = true := decide_eq_true late
  rw [expired]
  rcases active with rfl | rfl <;> cases e <;> rfl

theorem rearm (s : State) (expired : Bool) (h : locked s) :
    transition s .neutral expired true = .ready := by
  rcases h with rfl | rfl <;> rfl

structure Input where
  event : Event
  expired : Bool
  zero : Bool

def step (s : State) (i : Input) := transition s i.event i.expired i.zero

-- The two conditions must occur together, not at different times.
def noReset (i : Input) : Prop := ¬ (i.event = .neutral ∧ i.zero = true)

theorem staysLocked (s : State) (i : Input) (h : locked s) (blocked : noReset i) :
    locked (step s i) := by
  obtain ⟨e, expired, zero⟩ := i
  rcases h with rfl | rfl <;> cases e <;>
    simp_all [noReset, locked, step, transition]

-- Any finite prefix after a stop, including a mixture of orders and ticks.
theorem noRestart (s : State) (xs : List Input) (h : locked s)
    (blocked : ∀ i ∈ xs, noReset i) : locked (xs.foldl step s) := by
  induction xs generalizing s with
  | nil => exact h
  | cons i xs ih =>
    simp only [List.forall_mem_cons] at blocked
    exact ih _ (staysLocked s i h blocked.1) blocked.2

/- Ideal linear ramp to zero. One time quantum removes one signed-output
   unit of magnitude. At k quanta/ms, full output is 150*k units.
   This is exact integer arithmetic at arbitrary resolution, not a proof
   about JS rounding, scheduling, motor electronics or braking distance. -/

def rampMs : Nat := 150

def brake (p : Int) (dt : Nat) : Int :=
  if p ≥ 0 then max 0 (p - dt) else min 0 (p + dt)

theorem towardZero (p : Int) (dt : Nat) :
    (0 ≤ p → 0 ≤ brake p dt ∧ brake p dt ≤ p) ∧
    (p ≤ 0 → p ≤ brake p dt ∧ brake p dt ≤ 0) := by
  unfold brake
  split <;> omega

theorem combine (p : Int) (a b : Nat) :
    brake (brake p a) b = brake p (a + b) := by
  unfold brake
  split <;> split <;> omega

-- The output at every sample depends only on total braking time.
theorem ramp (p : Int) (ticks : List Nat) :
    ticks.foldl brake p = brake p ticks.sum := by
  induction ticks generalizing p with
  | nil => simp [brake] <;> split <;> omega
  | cons a rest ih => rw [List.foldl_cons, ih, combine, List.sum_cons]

theorem bothZero (k : Nat) (left right : Int) (ticks : List Nat)
    (hl : left.natAbs ≤ rampMs * k) (hr : right.natAbs ≤ rampMs * k)
    (elapsed : ticks.sum ≥ 150 * k) :
    ticks.foldl brake left = 0 ∧ ticks.foldl brake right = 0 := by
  unfold rampMs at hl hr
  rw [ramp, ramp]
  unfold brake
  split <;> split <;> omega

-- Emit the actual transition function for comparison with JavaScript.
def states : List State := [.idle, .ready, .run, .stopped]
def events : List Event := [.tick, .stop, .off, .neutral, .drive, .start, .keep, .cancel, .finish]
theorem allStates (s : State) : s ∈ states := by cases s <;> decide
theorem allEvents (e : Event) : e ∈ events := by cases e <;> decide

def tag [Repr α] (v : α) : String := ((reprStr v).splitOn ".").getLast!

end Rover

open Rover

def main : IO Unit := do
  IO.println s!"{quietMs} {rampMs}"
  for s in states do
    for e in events do
      for expired in [false, true] do
        for zero in [false, true] do
          IO.println s!"{tag s} {tag e} {expired} {zero} {tag (transition s e expired zero)}"
