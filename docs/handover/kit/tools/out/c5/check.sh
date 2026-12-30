#!/bin/bash
# Quiet-PC checks after P8 (step 9), one after another, never two at once. About 1.5 hours for all of it.
# Page under test: play/qa-final.html (copy of the final qa.html). Page before: play/qa-p8start.html (4772e39).
# Page with part A alone: play/qa-p8a.html (left by the builder; the step "aonly" needs it).
# Step names can be given as arguments to run only those: shots fine entry pace aonly dust day
# A failed step does not stop the rest. Every exit code goes to out/c5/steps.txt, the last line names the
# steps that failed, and this script then exits with 1. Read the tables with: python out/c5/summary.py
cd /c/dev/lunar-robot-factory-simulator/logs/photoperf/work4 || exit 1
O=/c/dev/lunar-robot-factory-simulator/logs/photoperf/out/c5
export PYTHONUTF8=1
[ -f play/qa-final.html ] || { echo "copy play/qa.html to play/qa-final.html first" >&2; exit 2; }
BAD=""
step(){ echo "=== $1 $(date +%H:%M:%S)" >> $O/steps.txt; }
ran(){ echo "$1 exit $2 $(date +%H:%M:%S)" >> $O/steps.txt; [ "$2" = 0 ] || BAD="$BAD $1"; }
want(){ [ -z "$STEPS" ] && return 0; for x in $STEPS; do [ "$x" = "$1" ] && return 0; done; return 1; }
STEPS="$*"
# shots: every place of both visits, with pictures (logs/c5/vr-tour, vr-arrival) and the work done after entering
if want shots; then step shots
python -B logs/c5/pace.py traceq/tour traceq/arrival > $O/trace.txt 2>&1; ran trace $?
python -B logs/p6/check_trace.py logs/c5/traceq-tour.json > $O/check-tour.txt 2>&1; ran check-tour $?
python -B logs/p6/check_trace.py logs/c5/traceq-arrival.json > $O/check-arrival.txt 2>&1; ran check-arrival $?
fi
# fine: the same with the fine headset dust (the arrival with fine dust was never run before 2026-12-30)
if want fine; then step fine
python -B logs/c5/pace.py tracefineq/tour tracefineq/arrival > $O/tracefine.txt 2>&1; ran tracefine $?
python -B logs/p6/check_trace.py logs/c5/tracefineq-tour.json > $O/check-fine.txt 2>&1; ran check-fine $?
python -B logs/p6/check_trace.py logs/c5/tracefineq-arrival.json > $O/check-fine-arrival.txt 2>&1; ran check-fine-arrival $?
fi
# entry: the wait after "enter VR". One tag is before, after, after, before, so two tags make 4 runs of each page.
# A tag that already has its runs is skipped: after a new build, move the old logs/c5/entry-*.json away first.
if want entry; then step entry
python -B logs/c5/entry.py tour/q1 landing/q1 tour/q2 landing/q2 > $O/entry.txt 2>&1; ran entry $?
C5_BEFORE=qa-c3b.html python -B logs/c5/entry.py tour/c3q1 landing/c3q1 > $O/entry-c3.txt 2>&1; ran entry-c3 $?
fi
# pace: every place, page before against the final page, headings fixed
if want pace; then step pace
python -B logs/c5/pace.py p8sq1/tour postq1/tour postq2/tour p8sq2/tour p8sq1/arrival postq1/arrival postq2/arrival p8sq2/arrival > $O/pace.txt 2>&1; ran pace $?
fi
# aonly: part A alone (the new wheel soil without the fewer draw calls of part B) against the page before, on the ride
if want aonly; then step aonly
if [ -f play/qa-p8a.html ]; then
python -B logs/c5/pace.py p8sq3/tour/ride/stop p8aq1/tour/ride/stop p8aq2/tour/ride/stop p8sq4/tour/ride/stop > $O/aonly.txt 2>&1; ran aonly $?
else echo "play/qa-p8a.html is missing" > $O/aonly.txt; ran aonly 9; fi
fi
# dust: light against fine headset dust on the final page
if want dust; then step dust
python -B logs/c5/pace.py lightq1/tour/ride/stop fineq1/tour/ride/stop fineq2/tour/ride/stop lightq2/tour/ride/stop > $O/dust.txt 2>&1; ran dust $?
fi
# day: the wait when the day is changed
if want day; then step day
python -B logs/c5/day.py p8sq1 postq1 postq2 p8sq2 > $O/day.txt 2>&1; ran day $?
fi
if [ -n "$BAD" ]; then step "done, FAILED:$BAD"; echo "failed:$BAD" >&2; exit 1; fi
step done
