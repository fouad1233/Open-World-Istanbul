#!/bin/bash
# emulator.sh <apk> <folder> [lavapipe|swiftshader]: opens the APK on an emulated phone, begins a new game with a finger and takes pictures.
# For Linux with KVM and the Android SDK (GitHub's machines have both). The two words choose the program that stands in for the graphics card.
set -uo pipefail
apk=$1 out=$2 card=${3:-lavapipe} id=io.github.fouad1233.openworldistanbul
sdk=${ANDROID_HOME:?} image='system-images;android-34;google_apis;x86_64'
export PATH="$sdk/cmdline-tools/latest/bin:$sdk/emulator:$sdk/platform-tools:$PATH"
# The two tools do not look for a phone in the same folder by themselves.
export ANDROID_USER_HOME="$HOME/.android" ANDROID_AVD_HOME="$HOME/.android/avd"
mkdir -p "$out" "$ANDROID_AVD_HOME"

sudo chmod 666 /dev/kvm
yes | sdkmanager --licenses > /dev/null 2>&1
sdkmanager --install "$image" emulator platform-tools > "$out/sdk.txt" 2>&1 || exit 1
echo no | avdmanager create avd -n phone -k "$image" -d pixel_7 --force > /dev/null || exit 1
printf 'hw.ramSize=9216\nhw.lcd.width=1080\nhw.lcd.height=2340\nhw.lcd.density=420\ndisk.dataPartition.size=6G\n' >> "$ANDROID_AVD_HOME/phone.avd/config.ini"
if [ "$card" = lavapipe ]; then
  sudo apt-get update -q > /dev/null; sudo apt-get install -y -q mesa-vulkan-drivers libgl1-mesa-dri xvfb libpulse0 libnss3 libxcomposite1 libxcursor1 libxi6 libxtst6 libxkbfile1 libxkbcommon-x11-0 libxcb-cursor0 > /dev/null
  export VK_ICD_FILENAMES=$(ls /usr/share/vulkan/icd.d/lvp_icd*.json | head -1) VK_DRIVER_FILES=$(ls /usr/share/vulkan/icd.d/lvp_icd*.json | head -1) LIBGL_ALWAYS_SOFTWARE=1
  start=(xvfb-run -a emulator -gpu host)
else
  start=(emulator -no-window -gpu swiftshader_indirect)
fi
"${start[@]}" -avd phone -no-audio -no-boot-anim -no-snapshot -memory 9216 -cores 4 > "$out/emulator.txt" 2>&1 &
timeout 600 adb wait-for-device || exit 1
for _ in $(seq 1 100); do [ "$(adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')" = 1 ] && break; sleep 4; done
adb shell getprop ro.product.cpu.abilist | tee "$out/phone.txt"
adb shell settings put global window_animation_scale 0
adb shell settings put secure immersive_mode_confirmations confirmed
adb shell svc power stayon true
adb install "$apk" || exit 1

adb logcat -c
adb shell am start -W -n "$id/dev.threert.play.MainActivity"
picture() { adb exec-out screencap -p > "$out/$1.png"; }
# The interface is a web page, whose words the phone reads out to whoever cannot see them. So the test finds them, too.
tap() {
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb exec-out cat /sdcard/ui.xml > "$out/ui.xml"
  local at; at=$(grep -o "text=\"$1\"[^>]*bounds=\"[^\"]*\"" "$out/ui.xml" | head -1 | grep -o '\[[0-9]*,[0-9]*\]' | tr -d '[]' | tr '\n' ',')
  [ -n "$at" ] || return 1
  IFS=, read -r a b c d _ <<< "$at"; adb shell input tap $(((a + c) / 2)) $(((b + d) / 2))
}
state=starts since=0
for n in $(seq -w 1 "${PICTURES:-180}"); do
  sleep 10
  picture "$n"
  adb shell pidof "$id" > /dev/null || { echo "picture $n: the program is gone"; state=gone; break; }
  adb shell dumpsys meminfo "$id" 2> /dev/null | grep -m1 'TOTAL PSS' | sed "s/^/picture $n: $state /" | tee -a "$out/memory.txt"
  if [ "$state" = starts ] && tap 'Yeni oyun'; then state=begun; since=$n; echo "picture $n: a new game"; fi
  if [ "$state" = begun ] && tap 'Eğitimi geç'; then state=walks; echo "picture $n: no lesson"; continue; fi
  # Then the left thumb pushes forward for a while.
  [ "$state" != walks ] || { adb shell input swipe 420 800 420 560 6000 & sleep 4; picture "$n-walks"; wait $!; walked=$((${walked:-0} + 1)); [ "$walked" -lt 8 ] || break; }
done
adb shell dumpsys meminfo "$id" > "$out/meminfo.txt" 2>&1
# What a program leaves behind when it dies.
[ "$state" != gone ] || { adb root > /dev/null 2>&1; sleep 3; adb pull /data/tombstones "$out/tombstones" > /dev/null 2>&1; }
adb logcat -d -v time > "$out/logcat-all.txt"
grep -E 'ThreeRT|AndroidRuntime|DEBUG|libc |lowmemorykiller|ActivityManager.*istanbul' "$out/logcat-all.txt" | tail -600 > "$out/logcat.txt"
gzip -9 "$out/logcat-all.txt"
tail -40 "$out/logcat.txt"
echo "$state" | tee "$out/state.txt"
adb emu kill > /dev/null 2>&1
[ "$state" = walks ]
