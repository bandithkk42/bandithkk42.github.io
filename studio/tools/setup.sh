#!/bin/bash
# ติดตั้งเครื่องมือทำคลิปบนเครื่อง Linux เปล่า ๆ (ครั้งเดียวต่อเครื่อง):  bash studio/tools/setup.sh
# ได้ Python ที่มี Blender (bpy) อยู่ที่ studio/.cache/venv/bin/python
set -e
cd "$(dirname "$0")/.."
[ -x .cache/venv/bin/python ] || python3 -m venv .cache/venv
.cache/venv/bin/pip install -q --upgrade pip
.cache/venv/bin/pip install -q bpy==5.3.1 numpy scipy pillow scikit-image                       # Blender + คณิตศาสตร์ + ภาพ
command -v ffmpeg >/dev/null || (apt-get update -q && apt-get install -y -q ffmpeg)               # รวมไฟล์คลิป
[ -f /usr/share/sounds/sf2/FluidR3_GM.sf2 ] || (apt-get update -q && apt-get install -y -q fluidsynth fluid-soundfont-gm)   # เครื่องดนตรี
node -e "require('playwright')" 2>/dev/null || [ -d /opt/node22/lib/node_modules/playwright ] || npm install --no-save playwright   # เบราว์เซอร์ไร้จอ
.cache/venv/bin/python -c "import bpy; print('พร้อมใช้ Blender', bpy.app.version_string)"
