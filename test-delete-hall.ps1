$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzYzMywiZXhwIjoxNzk3NDY4NDMzfQ.PJRrdVajMOCAGT1gkgMiAbb4JPsnPlRM56rhL24XkwM"
$headers = @{ Authorization = "Bearer $token" }

try {
    $response = Invoke-WebRequest -Uri 'http://localhost:3000/api/halls/cmxjj585x0001gyuj1ude74jl' -Method DELETE -Headers $headers -UseBasicParsing
    Write-Host ("Status: " + $response.StatusCode)
    Write-Host ("Content: " + $response.Content)
} catch {
    $status = $_.Exception.Response.StatusCode.value__
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $content = $reader.ReadToEnd()
    Write-Host ("Status: " + $status)
    Write-Host ("Content: " + $content)
}