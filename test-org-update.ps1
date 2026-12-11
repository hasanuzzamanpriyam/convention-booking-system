$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzYzMywiZXhwIjoxNzk3NDY4NDMzfQ.PJRrdVajMOCAGT1gkgMiAbb4JPsnPlRM56rhL24XkwM"
$headers = @{ Authorization = "Bearer $token" }

$body = @{
    name = "Royal Bengal Convention Center Updated"
    slug = "royal-bengal-convention-center"
    address = "House 42, Road 11, Banani, Dhaka 1213, Bangladesh"
    city = "Dhaka"
    phone = "+880 1711-000111"
    description = "Premier convention center in the heart of Banani"
} | ConvertTo-Json -Compress

try {
    $response = Invoke-WebRequest -Uri 'http://localhost:3000/api/organization' -Method PATCH -Headers $headers -ContentType 'application/json' -Body $body -UseBasicParsing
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