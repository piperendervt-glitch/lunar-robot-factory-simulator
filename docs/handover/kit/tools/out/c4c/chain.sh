#!/bin/bash
# After my look at the new pictures: fine-dust pictures and trace, the films, then the quiet timings.
# One after another; nothing else of mine may use the GPU meanwhile.
O=/c/dev/lunar-robot-factory-simulator/logs/photoperf/out/c4c
echo "chain start $(date +%H:%M:%S)" >> $O/chain.txt
bash $O/check.sh fine; echo "fine exit $? $(date +%H:%M:%S)" >> $O/chain.txt
sh $O/material.sh > $O/material.txt 2>&1; echo "material exit $? $(date +%H:%M:%S)" >> $O/chain.txt
bash $O/check.sh entry pace dust day; echo "timings exit $? $(date +%H:%M:%S)" >> $O/chain.txt
echo "chain done $(date +%H:%M:%S)" >> $O/chain.txt
