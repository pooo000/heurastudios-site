#!/bin/bash
# encode.sh <frames dir> <first frame> <count> <out base>: the loop as the site wants it (an .mp4 first and a .webm,
# the camera half at 640 x 480 for phones, and each one's first frame as a .webp poster)
set -e
DIR=$1; FIRST=$2; COUNT=$3; OUT=$4
IN="-framerate 30 -start_number $FIRST -i $DIR/%05d.png -frames:v $COUNT"
ffmpeg -v error -y $IN -an -c:v libx264 -preset veryfast -crf 25 -pix_fmt yuv420p -movflags +faststart $OUT.mp4
ffmpeg -v error -y $IN -an -c:v libvpx-vp9 -crf 40 -b:v 0 -row-mt 1 -cpu-used 4 -deadline good -pix_fmt yuv420p $OUT.webm
PH="crop=960:720:0:0,scale=640:480:flags=lanczos"
ffmpeg -v error -y $IN -an -vf "$PH" -c:v libx264 -preset veryfast -crf 25 -pix_fmt yuv420p -movflags +faststart $OUT-phone.mp4
ffmpeg -v error -y $IN -an -vf "$PH" -c:v libvpx-vp9 -crf 40 -b:v 0 -row-mt 1 -cpu-used 4 -deadline good -pix_fmt yuv420p $OUT-phone.webm
ffmpeg -v error -y -i $DIR/$(printf %05d $FIRST).png -c:v libwebp -quality 78 $OUT.webp
ffmpeg -v error -y -i $DIR/$(printf %05d $FIRST).png -vf "$PH" -c:v libwebp -quality 78 $OUT-phone.webp
ls -la $OUT*
