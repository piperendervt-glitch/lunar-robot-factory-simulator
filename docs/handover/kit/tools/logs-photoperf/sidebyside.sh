#!/bin/sh
# usage: sidebyside.sh <before.mp4> <after.mp4> <out.mp4> [left label] [right label]
L="${4:-今}"; R="${5:-変更後}"
F='C\:/Windows/Fonts/meiryob.ttc'
ffmpeg -nostdin -v error -y -i "$1" -i "$2" -filter_complex "[0:v]drawtext=fontfile='$F':text='$L':x=24:y=20:fontsize=40:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=10[a];[1:v]drawtext=fontfile='$F':text='$R':x=24:y=20:fontsize=40:fontcolor=white:box=1:boxcolor=black@0.55:boxborderw=10[b];[a][b]hstack=inputs=2[v]" -map "[v]" -c:v libx264 -preset medium -crf 18 -pix_fmt yuv420p -movflags +faststart "$3"
