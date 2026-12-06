param([string] $Serial = 'emulator-5556', [string] $Mode = 'all')
$ErrorActionPreference = 'Stop'
if ($Serial -notmatch '^emulator-\d+$') { throw 'Run on a disposable Android emulator only.' }
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA/Android/Sdk" }
$buildTools = "$sdk/build-tools/36.0.0"
$androidJar = "$sdk/platforms/android-36/android.jar"
$jdk = Split-Path (Get-Command java.exe).Source
$out = Join-Path $env:TEMP 'orbit-finance-261-regression'
New-Item -ItemType Directory -Force -Path $out,"$out/classes","$out/dex" | Out-Null
function Run {
    $exe = $args[0]
    & $exe @($args | Select-Object -Skip 1)
    if ($LASTEXITCODE -ne 0) { throw "$exe failed with exit code $LASTEXITCODE" }
}
$manifest = @'
<manifest xmlns:android="http://schemas.android.com/apk/res/android" package="com.orbit.smoke" android:versionCode="1" android:versionName="1.0">
 <uses-sdk android:minSdkVersion="28" android:targetSdkVersion="36" />
 <application android:label="Orbit Gallery regression" />
 <instrumentation android:name="com.orbit.smoke.OrbitFinanceTest" android:targetPackage="com.orbit.messenger" android:functionalTest="true" />
</manifest>
'@
[IO.File]::WriteAllText("$out/AndroidManifest.xml", $manifest)
Run "$jdk/javac.exe" --release 11 -encoding UTF-8 -cp $androidJar -d "$out/classes" "$PSScriptRoot/OrbitFinanceTest.java"
Run "$jdk/jar.exe" cf "$out/classes.jar" -C "$out/classes" .
Run "$buildTools/d8.bat" --lib $androidJar --min-api 28 --output "$out/dex" "$out/classes.jar"
Run "$buildTools/aapt2.exe" link --manifest "$out/AndroidManifest.xml" -I $androidJar -o "$out/unsigned.apk"
Push-Location "$out/dex"
try { Run "$buildTools/aapt.exe" add -k "$out/unsigned.apk" 'classes.dex' } finally { Pop-Location }
Run "$buildTools/zipalign.exe" -f 4 "$out/unsigned.apk" "$out/aligned.apk"
Run "$buildTools/apksigner.bat" sign --ks "$env:USERPROFILE/.android/debug.keystore" --ks-pass pass:android --key-pass pass:android --ks-key-alias androiddebugkey --out "$out/gallery-test.apk" "$out/aligned.apk"
Run "$sdk/platform-tools/adb.exe" -s $Serial install -r "$out/gallery-test.apk"
$result = & "$sdk/platform-tools/adb.exe" -s $Serial shell am instrument -e mode $Mode -w com.orbit.smoke/.OrbitFinanceTest
$result
if ($LASTEXITCODE -ne 0 -or !($result -match '^PASS Finance Android')) { throw 'Activity instrumentation failed.' }

