# Test rate limiting on change-password (5 requests per 15 min)
$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzYzMywiZXhwIjoxNzk3NDY4NDMzfQ.PJRrdVajMOCAGT1gkgMiAbb4JPsnPlRM56rhL24XkwM"
$headers = @{ Authorization = "Bearer $token" }

$i = 1
while ($i -le 7) {
    $body = @{
        currentPassword = "wrongpassword"
        newPassword = "password123"
        confirmPassword = "password123"
    } | ConvertTo-Json -Compress
    try {
        $response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/change-password' -Method POST -Headers $headers -ContentType 'application/json' -Body $body -UseBasicParsing
        Write-Host ("Request " + $i + ": Status " + $response.StatusCode + " - " + $response.Content)
    } catch {
        $status = $_.Exception.Response.StatusCode.value__
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $content = $reader.ReadToEnd()
        Write-Host ("Request " + $i + ": Status " + $status + " - " + $content)
    }
    $i++
}