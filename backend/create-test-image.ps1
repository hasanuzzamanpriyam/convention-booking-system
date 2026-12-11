Add-Type -AssemblyName System.Drawing
$bmp = New-Object System.Drawing.Bitmap(100,100)
$graphics = [System.Drawing.Graphics]::FromImage($bmp)
$graphics.Clear('Red')
$bmp.Save('test-image.png', [System.Drawing.Imaging.ImageFormat]::Png)
$graphics.Dispose()
$bmp.Dispose()
Write-Host "Created test-image.png"