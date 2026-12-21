$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$androidDir = $PSScriptRoot
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$bt = "$sdk\build-tools\34.0.0"
$androidJar = "$sdk\platforms\android-34\android.jar"
$jdk = "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot\bin"
$build = "$androidDir\build"
$www = "$androidDir\assets\www"

Write-Host "[1/8] copy www"
if (Test-Path $www) { Remove-Item $www -Recurse -Force }
New-Item -ItemType Directory -Path $www | Out-Null
Copy-Item "$root\index.html" "$www\index.html"
Copy-Item "$root\src" "$www\src" -Recurse
Copy-Item "$root\vendor" "$www\vendor" -Recurse
Copy-Item "$root\assets" "$www\assets" -Recurse

Write-Host "[2/8] icon + res"
New-Item -ItemType Directory -Path $build -Force | Out-Null
foreach ($sub in @('res', 'gen', 'classes')) {
  $p = Join-Path $build $sub
  if (Test-Path $p) { Remove-Item $p -Recurse -Force }
  New-Item -ItemType Directory -Path $p -Force | Out-Null
}
New-Item -ItemType Directory -Path "$build\res\mipmap-xxhdpi" -Force | Out-Null
Add-Type -AssemblyName System.Drawing
$srcImg = [System.Drawing.Image]::FromFile("$root\assets\gta6_logo.png")
$bmp = New-Object System.Drawing.Bitmap 192, 192
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.Clear([System.Drawing.Color]::FromArgb(5, 7, 12))
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$scale = [Math]::Min(192 / $srcImg.Width, 192 / $srcImg.Height)
$w = [int]($srcImg.Width * $scale); $h = [int]($srcImg.Height * $scale)
$g.DrawImage($srcImg, [int]((192 - $w) / 2), [int]((192 - $h) / 2), $w, $h)
$g.Dispose()
$bmp.Save("$build\res\mipmap-xxhdpi\ic_launcher.png", [System.Drawing.Imaging.ImageFormat]::Png)
$bmp.Dispose(); $srcImg.Dispose()

Write-Host "[3/8] aapt2 compile"
& "$bt\aapt2.exe" compile --dir "$build\res" -o "$build\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "[4/8] aapt2 link"
& "$bt\aapt2.exe" link -o "$build\base.apk" -I $androidJar --manifest "$androidDir\AndroidManifest.xml" -R "$build\res.zip" --auto-add-overlay --java "$build\gen"
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "[5/8] javac"
$rJava = Get-ChildItem "$build\gen" -Recurse -Filter R.java | Select-Object -First 1 -ExpandProperty FullName
& "$jdk\javac.exe" -encoding UTF-8 -source 11 -target 11 -Xlint:-options -classpath $androidJar -d "$build\classes" "$androidDir\src\com\neoncoast\five\MainActivity.java" "$androidDir\src\com\neoncoast\five\AssetClient.java" $rJava
if ($LASTEXITCODE -ne 0) { throw "javac failed" }
$env:JAVA_HOME = "C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot"

Write-Host "[6/8] d8"
Push-Location $build
$cls = Get-ChildItem "$build\classes" -Recurse -Filter *.class | ForEach-Object { $_.FullName.Substring($build.Length + 1) }
& "$bt\d8.bat" --lib $androidJar --min-api 24 --output "." $cls
$d8code = $LASTEXITCODE
Pop-Location
if ($d8code -ne 0) { throw "d8 failed" }

Write-Host "[7/8] package"
Copy-Item "$build\base.apk" "$build\unsigned.apk" -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$build\unsigned.apk", 'Update')
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$build\classes.dex", "classes.dex", 'Optimal') | Out-Null
$assetRoot = "$androidDir\assets"
$prefixLen = $assetRoot.Length + 1
Get-ChildItem $assetRoot -Recurse -File | ForEach-Object {
  $rel = 'assets/' + $_.FullName.Substring($prefixLen).Replace('\', '/')
  [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, $rel, 'Optimal') | Out-Null
}
$zip.Dispose()

Write-Host "[8/8] align + sign"
& "$bt\zipalign.exe" -f 4 "$build\unsigned.apk" "$build\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }
$ks = "$androidDir\debug.keystore"
if (-not (Test-Path $ks)) {
  $ErrorActionPreference = 'Continue'
  & "$jdk\keytool.exe" -genkeypair -keystore $ks -storepass android -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Android Debug,O=Android,C=US" 2>&1 | Out-Null
  $ErrorActionPreference = 'Stop'
}
$ErrorActionPreference = 'Continue'
$out = "$androidDir\NeonCoast5.apk"
& "$bt\apksigner.bat" sign --ks $ks --ks-pass pass:android --key-pass pass:android --out $out "$build\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }
& "$bt\apksigner.bat" verify --print-certs $out 2>&1 | Select-Object -First 2
$ErrorActionPreference = 'Stop'
Get-Item $out | Select-Object FullName, Length
