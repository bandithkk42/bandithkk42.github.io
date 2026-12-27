# ทายคำจากภาพ (แอป Android สำหรับไลฟ์ TikTok)

เกมที่เจ้าของช่องเปิดบนมือถือตัวเองแล้วแชร์หน้าจอเข้าไลฟ์ TikTok คนดูไม่ต้องลงอะไร
ดูภาพแล้วพิมพ์คำตอบในแชทไลฟ์ คนแรกที่ถูกได้ 1 คะแนน ส่งของขวัญถึงขั้นต่ำ เกมจะเปิดคำใบ้ให้

- แอปอ่านแชทจากหน้าไลฟ์ของช่องตัวเองบน tiktok.com โดยตรง (หน้าเว็บซ่อนอยู่หลังเกม) ไม่มีเซิร์ฟเวอร์ ไม่ผ่านบริการอื่น
- ใช้กับไลฟ์ของตัวเอง ขณะไลฟ์เท่านั้น
- ไม่ได้ทำโดย TikTok และไม่เกี่ยวข้องกับ TikTok ถ้า TikTok เปลี่ยนหน้าเว็บ อาจต้องแก้ `reader.js`

## สร้างไฟล์แอป

```bash
bash tools/build.sh
```

ได้ `build/guess-live-1.0.apk` เครื่องมือโหลดเองครั้งแรก ไม่ต้องมี Android Studio
รุ่นใหม่ต้องเพิ่มเลข เช่น `VERSION=1.1 CODE=2 bash tools/build.sh` และเซ็นด้วยกุญแจเดิมใน `.keys/` (ไม่อยู่ใน GitHub) ไม่งั้นต้องถอนแอปเก่าออกก่อน

ค่าเริ่มต้นเฉพาะเครื่อง (ไม่อยู่ใน GitHub): `app/src/main/assets/game/local.json` เช่น `{"user": "ชื่อช่อง"}`

## ส่วนต่าง ๆ

| ไฟล์ | หน้าที่ |
|---|---|
| `app/src/main/assets/game/js/puzzles.js` | คำถามทั้งหมด เพิ่มข้อใหม่ที่นี่ |
| `…/js/game.js` `thai.js` `gifts.js` | กติกา ตรวจคำตอบภาษาไทย นับของขวัญ |
| `…/js/live.js` `feed.js` | ดูแลหน้าไลฟ์ ต่อใหม่เอง รวมแชทไม่ให้ซ้ำ |
| `…/js/view.js` `sound.js` `demo.js` | หน้าจอ เสียง คนดูจำลองในโหมดลองเล่น |
| `app/src/main/assets/reader.js` | อ่านแชทกับของขวัญจากหน้าไลฟ์ |
| `app/src/main/java/` | เปลือกแอป: ช่องเกมกับช่อง TikTok ที่ซ่อนอยู่ |
| `tools/art/` | สคริปต์ Blender ที่วาดฉากและภาพใบ้ที่ทำเอง |

## ทดสอบ

```bash
node --test
```

`tests/fake/` คือหน้าไลฟ์จำลองสำหรับทดสอบ (ไม่ใช่ TikTok จริง) `node tools/preview.mjs` เปิดเกมในเบราว์เซอร์เพื่อดูหน้าตา

## เครดิต

- ภาพใบ้ส่วนใหญ่: Fluent Emoji ของ Microsoft (MIT ดูด้านล่าง) ภาพที่เหลือ ฉาก และเสียงทำเอง
- ตัวอักษร Mitr และ Kanit ของ Cadson Demak (SIL Open Font License อยู่ใน `app/src/main/assets/game/fonts/`)
- androidx.webkit ของ Google (Apache License 2.0, https://www.apache.org/licenses/LICENSE-2.0)

### Fluent Emoji

MIT License

Copyright (c) Microsoft Corporation.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
