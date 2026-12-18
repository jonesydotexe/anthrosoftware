#!/usr/bin/env bash
# Only an empty hosted emulator. No external devices or personal app data.
set -euo pipefail
[[ ${TEST_DESKTOP:-} == github-hosted && $RUNNER_OS == Linux ]]
export PATH="$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$ANDROID_HOME/platform-tools:$PATH"
image='system-images;android-34;google_apis;x86_64'
sdkmanager "$image" >/dev/null
avdmanager create avd -n mytho -k "$image" -d pixel_6 <<<no
sudo setfacl -m "u:$(id -un):rw" /dev/kvm
emulator -avd mytho -no-window -no-snapshot -no-audio -no-boot-anim -gpu swiftshader_indirect -port 5554 >"$RUNNER_TEMP/boot.log" 2>&1 &
vm=$!
python3 -m http.server 8787 --bind 127.0.0.1 --directory mytho &
web=$!
trap 'kill "$vm" "$web" 2>/dev/null || true' EXIT
export ANDROID_SERIAL=emulator-5554
timeout 180 adb wait-for-device || { tail "$RUNNER_TEMP/boot.log"; exit 1; }
timeout 180 bash -c 'until adb shell getprop sys.boot_completed | grep -q 1; do sleep 2; done'
[[ $(adb shell getprop ro.kernel.qemu) == 1 ]]
adb shell input keyevent 82
adb reverse tcp:8787 tcp:8787
adb install android-reader/build/outputs/apk/phone/debug/*.apk
adb shell pm list packages | grep -Ei 'chrome|talkback|tts'
adb shell settings put secure enabled_accessibility_services com.android.talkback/com.google.android.marvin.talkback.TalkBackService
adb shell settings put secure accessibility_enabled 1
sleep 10
adb shell input keyevent HOME
adb shell am set-debug-app --persistent com.android.chrome
adb shell 'echo "chrome --no-first-run --disable-fre" > /data/local/tmp/chrome-command-line'
adb shell am start -W -a android.intent.action.VIEW -d 'http://127.0.0.1:8787/site/#options' com.android.chrome
sleep 6
adb shell dumpsys window | grep mCurrentFocus
for i in {1..15}; do
  adb shell input keyevent TAB
  sleep 1
done
adb logcat -d -v brief | grep -i 'Speaking fragment text=' | tail -60 >"$RUNNER_TEMP/phrases" || true
grep -iE 'light mode|continuous|discrete|geometry guides' "$RUNNER_TEMP/phrases" || true
for phrase in 'light mode' 'continuous' 'discrete' 'geometry guides'; do
  grep -qi "$phrase" "$RUNNER_TEMP/phrases" || { echo "Missing TalkBack fragment for $phrase"; exit 1; }
done
