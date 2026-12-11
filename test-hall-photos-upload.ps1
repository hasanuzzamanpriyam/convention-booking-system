$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzYzMywiZXhwIjoxNzk3NDY4NDMzfQ.PJRrdVajMOCAGT1gkgMiAbb4JPsnPlRM56rhL24XkwM"
$headers = @{ Authorization = "Bearer $token" }

$filePath = "C:\laragon\www\convention-booking-system\backend\test-image.png"
$bytes = [System.IO.File]::ReadAllBytes($filePath)
$base64 = [Convert]::ToBase64String($bytes)

# Use multipart form data for file upload
$boundary = "----WebKitFormBoundary" + [Guid]::NewGuid().ToString("N")
$body = @()
$body += "--$boundary"
$body += 'Content-Disposition: form-data; name="photos"; filename="test-image.png"'
$body += "Content-Type: image/png"
$body += ""
$body += $base64
$body += "--$boundary"
$body += 'Content-Disposition: form-data; name="hallId"'
$body += ""
$body += "cmxgthdz4000d1uz134c3kqod"
$body += "--$boundary--"
$bodyContent = $body -join "`r`n"

$headers["Content-Type"] = "multipart/form-data; boundary=$boundary"

try {
    $response = Invoke-WebRequest -Uri 'http://localhost:3000/api/upload/hall-photos' -Method POST -Headers $headers -Body $bodyContent -UseBasicParsing
    Write-Host ("Status: " + $response.StatusCode)
    Write-Host ("Content: " + $response.Content)
} catch {
    Write-Host ("Exception: " + $_.Exception.Message)
    if ($_.Exception.Response -ne $null) {
        $status = $_.Exception.Response.StatusCode.value__
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $content = $reader.ReadToEnd()
        Write-Host ("Status: " + $status)
        Write-Host ("Content: " + $content)
    }
}