#!/bin/sh
# Checkpoint 4 films from the final page (play/qa-final.html). GPU work: run only when no timing runs.
cd /c/dev/lunar-robot-factory-simulator/logs/photoperf || exit 1
export PYTHONUTF8=1 PP_WORK=work
O=out/c4c
echo "material start $(date +%H:%M:%S)"
# 1: headset pairs (left eye), checkpoint 3 page against the final page
for v in c3b final; do
 python clip.py qa-$v.html $O/ride-$v.mp4 --place ride --from 45 --secs 10 --swing 0.3 || exit 1
 python clip.py qa-$v.html $O/stop-$v.mp4 --place stop --secs 10 --swing 0.5 || exit 1
done
echo "clips done $(date +%H:%M:%S)"
sh sidebyside.sh $O/ride-c3b.mp4 $O/ride-final.mp4 $O/pair-ride.mp4 "前（3 回目の確認の時）" "後（8 番と影の直し）" || exit 1
sh sidebyside.sh $O/stop-c3b.mp4 $O/stop-final.mp4 $O/pair-stop.mp4 "前（3 回目の確認の時）" "後（8 番と影の直し）" || exit 1
printf "file 'pair-ride.mp4'\nfile 'pair-stop.mp4'\n" > $O/pair-list.txt
ffmpeg -nostdin -v error -y -f concat -safe 0 -i $O/pair-list.txt -c:v libx264 -preset slow -crf 22 -maxrate 6000k -bufsize 12000k -pix_fmt yuv420p -movflags +faststart $O/photoreal-check4-headset.mp4 || exit 1
echo "pairs done $(date +%H:%M:%S)"
# 2: the film path of step 7 on the final state (pretend recording of the guided tour, 30 s of the ride)
( cd work && python -u -B tools/film.py logs/p7/recordings/tour ../$O/film-tour.mp4 --size 1920x1080 --fps 30 --start 98.69 --end 128.69 --no-fog ) || exit 1
F='C\:/Windows/Fonts/meiryob.ttc'
ffmpeg -nostdin -v error -y -i $O/film-tour.mp4 -vf "drawtext=fontfile='$F':text='7 番　記録した見学の動きから、1 コマずつ撮り直した絵（模擬の記録）':x=24:y=20:fontsize=34:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=10" \
 -c:v libx264 -preset slow -crf 23 -maxrate 4000k -bufsize 8000k -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart $O/photoreal-check4-film.mp4 || exit 1
ls -la $O/photoreal-check4-*.mp4
echo "material done $(date +%H:%M:%S)"
