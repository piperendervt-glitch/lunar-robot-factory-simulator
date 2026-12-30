#!/bin/bash
# Quiet-PC checks after P8 (step 9), one after another, never two at once.
# Page under test: play/qa-final.html (copy of the final qa.html). Page before: play/qa-p8start.html (4772e39).
# Step names can be given as arguments to run only those: shots fine entry pace dust day
cd /c/dev/lunar-robot-factory-simulator/logs/photoperf/work4 || exit 1
O=/c/dev/lunar-robot-factory-simulator/logs/photoperf/out/c5
export PYTHONUTF8=1
[ -f play/qa-final.html ] || { echo "copy play/qa.html to play/qa-final.html first" >&2; exit 2; }
step(){ echo "=== $1 $(date +%H:%M:%S)" >> $O/steps.txt; }
ran(){ echo "$1 exit $2 $(date +%H:%M:%S)" >> $O/steps.txt; }
want(){ [ -z "$STEPS" ] && return 0; for x in $STEPS; do [ "$x" = "$1" ] && return 0; done; return 1; }
STEPS="$*"
if want shots; then step shots
python -B logs/c5/pace.py traceq/tour traceq/arrival > $O/trace.txt 2>&1; ran trace $?
python -B logs/p6/check_trace.py logs/c5/traceq-tour.json > $O/check-tour.txt 2>&1; ran check-tour $?
python -B logs/p6/check_trace.py logs/c5/traceq-arrival.json > $O/check-arrival.txt 2>&1; ran check-arrival $?
fi
if want fine; then step fine
python -B logs/c5/pace.py tracefineq/tour > $O/tracefine.txt 2>&1; ran tracefine $?
python -B logs/p6/check_trace.py logs/c5/tracefineq-tour.json > $O/check-fine.txt 2>&1; ran check-fine $?
fi
if want entry; then step entry
python -B logs/c5/entry.py tour/q1 landing/q1 > $O/entry.txt 2>&1; ran entry $?
C5_BEFORE=qa-c3b.html python -B logs/c5/entry.py tour/c3q1 landing/c3q1 > $O/entry-c3.txt 2>&1; ran entry-c3 $?
fi
if want pace; then step pace
python -B logs/c5/pace.py p8sq1/tour postq1/tour postq2/tour p8sq2/tour p8sq1/arrival postq1/arrival postq2/arrival p8sq2/arrival > $O/pace.txt 2>&1; ran pace $?
fi
if want dust; then step dust
python -B logs/c5/pace.py lightq1/tour/ride/stop fineq1/tour/ride/stop fineq2/tour/ride/stop lightq2/tour/ride/stop > $O/dust.txt 2>&1; ran dust $?
fi
if want day; then step day
python -B logs/c5/day.py p8sq1 postq1 postq2 p8sq2 > $O/day.txt 2>&1; ran day $?
fi
step done
