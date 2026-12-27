#!/bin/bash
# สร้างไฟล์แอป Android:  bash tools/build.sh [ไฟล์.apk]
# ไม่ต้องใช้ Android Studio หรือ Gradle เครื่องมือทั้งหมดโหลดเองครั้งแรก (ลง .tools/)
# DEBUG=1 bash tools/build.sh ได้แอปที่ส่องหน้าเว็บข้างในได้ (ใช้ตอนหาปัญหาเท่านั้น)
# กุญแจเซ็นแอปอยู่ใน .keys/ (ไม่ขึ้น GitHub) ถ้ากุญแจเปลี่ยน ต้องถอนแอปเก่าออกก่อนลงตัวใหม่
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=${VERSION:-1.0}; CODE=${CODE:-1}; OUT=${1:-build/guess-live-$VERSION.apk}; T=.tools; B=build; SRC=app/src/main
unset JAVA_TOOL_OPTIONS _JAVA_OPTIONS
mkdir -p $T .keys; rm -rf $B/work; mkdir -p $B/work/{gen,classes,dex}

get() { [ -s "$T/$1" ] || { curl -fsSL --retry 3 -o "$T/$1.part" "$2"; mv "$T/$1.part" "$T/$1"; }; }
get r8.jar https://storage.googleapis.com/r8-releases/raw/8.7.18/r8lib.jar
get android.jar https://repo1.maven.org/maven2/org/robolectric/android-all/15-robolectric-13954326/android-all-15-robolectric-13954326.jar
get webkit.nupkg https://api.nuget.org/v3-flatcontainer/xamarin.androidx.webkit/1.12.1.2/xamarin.androidx.webkit.1.12.1.2.nupkg   # androidx.webkit ของ Google (Apache-2.0)
get apktool.jar https://repo1.maven.org/maven2/org/apktool/apktool-lib/3.0.3/apktool-lib-3.0.3.jar          # มี aapt2 รุ่นใหม่ (ของ apt เก่าเกินไป)
[ -s $T/aapt2 ] || { unzip -qoj $T/apktool.jar prebuilt/linux/aapt2 -d $T; chmod +x $T/aapt2; }
[ -s $T/webkit.jar ] || { unzip -qoj $T/webkit.nupkg aar/androidx.webkit.webkit.aar -d $T; unzip -qoj $T/androidx.webkit.webkit.aar classes.jar -d $T; mv $T/classes.jar $T/webkit.jar; }
for tool in javac zipalign apksigner; do command -v $tool > /dev/null || { echo "ขาด $tool: apt-get install -y openjdk-21-jdk-headless apksigner zipalign"; exit 1; }; done

# กุญแจเซ็นแอป
if [ ! -s .keys/guess-live.jks ]; then
  head -c 24 /dev/urandom | base64 | tr -d '/+=\n' > .keys/password.txt
  keytool -genkeypair -keystore .keys/guess-live.jks -storetype PKCS12 -alias game -keyalg RSA -keysize 3072 -validity 18250 -dname "CN=Guess Live" -storepass "$(cat .keys/password.txt)" 2> /dev/null
fi

$T/aapt2 compile --dir $SRC/res -o $B/work/res.zip
$T/aapt2 link -I $T/android.jar --manifest $SRC/AndroidManifest.xml --min-sdk-version 26 --target-sdk-version 35 --version-code "$CODE" --version-name "$VERSION" \
  ${DEBUG:+--debug-mode} -A $SRC/assets -0 webp -0 woff2 --java $B/work/gen -o $B/work/app.apk $B/work/res.zip
javac --release 11 -Xlint:all,-options,-processing,-classfile,-this-escape -Xmaxwarns 40 -encoding UTF-8 -cp $T/android.jar:$T/webkit.jar -d $B/work/classes $(find $SRC/java $B/work/gen -name '*.java')
java -cp $T/r8.jar com.android.tools.r8.D8 --release --min-api 26 --lib $T/android.jar --output $B/work/dex $(find $B/work/classes -name '*.class') $T/webkit.jar 2> $B/work/d8.log || { cat $B/work/d8.log; exit 1; }
(cd $B/work/dex && zip -q -X ../app.apk classes.dex)
zipalign -f -p 4 $B/work/app.apk $B/work/aligned.apk
apksigner sign --ks .keys/guess-live.jks --ks-key-alias game --ks-pass file:.keys/password.txt --v4-signing-enabled false --out "$OUT" $B/work/aligned.apk
apksigner verify --min-sdk-version 26 "$OUT" && zipalign -c -p 4 "$OUT" && ls -la "$OUT"
