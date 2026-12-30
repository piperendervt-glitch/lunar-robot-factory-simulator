#!/bin/bash
# Quiet-PC checks for checkpoint 4, one after another, never two at once.
# Page under test: play/qa-final.html (copy of the final qa.html). Page before: play/qa-c3b.html (checkpoint 3).
# Step names can be given as arguments to run only those: fine entry pace dust day
cd /c/dev/lunar-robot-factory-simulator/logs/photoperf/work || exit 1
O=/c/dev/lunar-robot-factory-simulator/logs/photoperf/out/c4c
export PYTHONUTF8=1
step(){ echo "=== $1 $(date +%H:%M:%S)" >> $O/steps.txt; }
ran(){ echo "$1 exit $2 $(date +%H:%M:%S)" >> $O/steps.txt; }
want(){ [ $# -eq 0 ] && return 0; local s=$1; shift; [ -z "$STEPS" ] && return 0; for x in $STEPS; do [ "$x" = "$s" ] && return 0; done; return 1; }
STEPS="$*"
if want fine; then step fine
python -B logs/c4c/pace.py tracefineq/tour > $O/tracefine.txt 2>&1; ran tracefine $?
python -B logs/p6/check_trace.py logs/c4c/tracefineq-tour.json > $O/check-fine.txt 2>&1; ran check-fine $?
fi
if want entry; then step entry
python -B logs/c4c/entry.py tour/q1 landing/q1 > $O/entry.txt 2>&1; ran entry $?
fi
if want pace; then step pace
python -B logs/c4c/pace.py c3q1/tour postq1/tour postq2/tour c3q2/tour c3q1/arrival postq1/arrival postq2/arrival c3q2/arrival > $O/pace.txt 2>&1; ran pace $?
fi
if want dust; then step dust
python -B logs/c4c/pace.py lightq1/tour/ride/stop fineq1/tour/ride/stop fineq2/tour/ride/stop lightq2/tour/ride/stop > $O/dust.txt 2>&1; ran dust $?
fi
if want day; then step day
python -B logs/c4c/day.py c3q1 postq1 postq2 c3q2 > $O/day.txt 2>&1; ran day $?
fi
step done
