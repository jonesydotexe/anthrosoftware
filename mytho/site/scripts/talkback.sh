#!/usr/bin/env bash
# Only an empty hosted emulator. No external devices or personal app data.
set -euo pipefail
[[ ${TEST_DESKTOP:-} == github-hosted && $RUNNER_OS == Linux ]]
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
export ANDROID_USER_HOME="$HOME/.android"
export ANDROID_AVD_HOME="$ANDROID_USER_HOME/avd"
mkdir -p "$ANDROID_AVD_HOME"
image='system-images;android-34;google_apis;x86_64'
sdkmanager "$image" >/dev/null
avdmanager create avd -n mytho -k "$image" -d pixel_6 --path "$ANDROID_AVD_HOME/mytho.avd" <<<no
test -s "$ANDROID_AVD_HOME/mytho.avd/config.ini"
printf 'avd.ini.encoding=UTF-8\npath=%s\ntarget=android-34\n' "$ANDROID_AVD_HOME/mytho.avd" >"$ANDROID_AVD_HOME/mytho.ini"
emulator -list-avds | grep -x mytho
sudo setfacl -m "u:$(id -un):rw" /dev/kvm
emulator -avd mytho -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader_indirect -port 5554 -grpc 8554 >"$RUNNER_TEMP/boot.log" 2>&1 &
vm=$!
python3 -m http.server 8787 --bind 127.0.0.1 --directory mytho &
web=$!
trap 'kill "$vm" "$web" 2>/dev/null || true' EXIT
export ANDROID_SERIAL=emulator-5554
for i in {1..60}; do
  kill -0 "$vm" || { tail -40 "$RUNNER_TEMP/boot.log"; exit 1; }
  if timeout 3 adb wait-for-device; then break; fi
done
timeout 180 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done'
[[ $(adb shell getprop ro.kernel.qemu) == 1 ]]
adb shell input keyevent 82
adb reverse tcp:8787 tcp:8787
adb install android-reader/build/outputs/apk/phone/debug/*.apk
adb shell pm list packages | grep -Ei 'chrome|talkback|tts'
adb shell dumpsys package com.android.chrome | grep 'versionName=' | head -1 || true
adb shell am set-debug-app --persistent com.android.chrome
adb shell 'echo "chrome --no-first-run --disable-fre" > /data/local/tmp/chrome-command-line'
adb shell am start -W -a android.intent.action.VIEW -d 'http://127.0.0.1:8787/site/#options' com.android.chrome
sleep 15
adb shell settings put secure enabled_accessibility_services com.android.talkback/com.google.android.marvin.talkback.TalkBackService
adb shell settings put secure accessibility_enabled 1
sleep 20
adb shell am start -W -a android.intent.action.VIEW -d 'http://127.0.0.1:8787/site/#options' com.android.chrome
sleep 10
for i in {1..4}; do
  window=$(adb shell dumpsys window | grep mCurrentFocus || true)
  echo "$window"
  if [[ $window == *"permissioncontroller.permission.ui.GrantPermissionsActivity"* ]]; then
    # Dismiss first-run permission requests without granting any permission.
    adb shell input keyevent BACK
    sleep 3
  elif [[ $window == *"Application Not Responding: com.google.android.apps.nexuslauncher"* ]]; then
    adb shell am force-stop com.google.android.apps.nexuslauncher
    adb shell am start -W -a android.intent.action.VIEW -d 'http://127.0.0.1:8787/site/#options' com.android.chrome
    sleep 8
  elif [[ $window == *ChromeTabbedActivity* ]]; then
    break
  else
    sleep 3
  fi
done
[[ $window == *ChromeTabbedActivity* ]]
phrases="$RUNNER_TEMP/phrases"
adb logcat -v brief -e 'Speaking fragment text=' >"$RUNNER_TEMP/speech.log" &
logger=$!
seen() {
  grep -Fi "Speaking fragment text=\"$1\"" "$RUNNER_TEMP/speech.log" | grep -q 'TYPE_VIEW_ACCESSIBILITY_FOCUSED'
}
for i in {1..22}; do
  adb shell input keyevent TAB
  sleep 2
  if seen 'geometry guides'; then break; fi
done
# Initial fragment navigation can start partway through the Options controls.
# Walk back with Shift+Tab from Geometry guides through Light mode.
for i in {1..5}; do
  adb shell input keycombination KEYCODE_SHIFT_LEFT KEYCODE_TAB
  sleep 3
  if seen 'light mode' && (( i >= 3 )); then break; fi
done
adb forward tcp:9222 localabstract:chrome_devtools_remote
result=0
PYTHONPATH="$RUNNER_TEMP" python3 -u mytho/site/scripts/android.py || result=$?
kill "$logger" || true
grep -i 'Speaking fragment text=' "$RUNNER_TEMP/speech.log" >"$phrases" || true
cat "$phrases"
adb shell dumpsys window | grep mCurrentFocus || true
adb shell dumpsys accessibility | grep -i 'talkback' | cut -c1-180 | head -10 || true
adb logcat -b crash -d | tail -20
for phrase in 'light mode' 'continuous' 'discrete' 'geometry guides'; do
  seen "$phrase" || { echo "Missing TalkBack focus fragment for $phrase"; exit 1; }
  echo "Verified TalkBack focus: $phrase"
done
exit "$result"
