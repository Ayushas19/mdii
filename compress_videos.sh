#!/bin/bash

# Wheelers PDI Video Compression Script
# This script requires ffmpeg to be installed on your system.
# Run this script from the root directory of the project.

mkdir -p content/compressed

for f in content/*.mp4; do
    if [ -f "$f" ]; then
        filename=$(basename "$f")
        echo "Compressing $filename..."
        # Settings: 
        # -crf 28 (Good balance of quality/size)
        # -preset faster (Faster compression)
        # -vf "scale='min(1280,iw)':-2" (Scale to max 720p height, preserving aspect ratio)
        # -vcodec libx264 -acodec aac
        ffmpeg -i "$f" -vcodec libx264 -crf 28 -preset faster -vf "scale='min(1280,iw)':-2" -acodec aac -movflags +faststart "content/compressed/$filename"
    fi
done

echo "Compression complete. Files are in content/compressed/"
echo "Please move them back to the content/ directory once you've verified them."
