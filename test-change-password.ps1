$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzYzMywiZXhwIjoxNzk3NDY4NDMzfQ.PJRrdVajMOCAGT1gkgMiAbb4JPsnPlRM56rhL24XkwM"
$headers = @{ Authorization = "Bearer $token" }
$body = @{
    currentPassword = "newpassword123"
    newPassword = "password123"
    confirmPassword = "password123"
} | ConvertTo-Json -Compress
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/change-password' -Method POST -Headers $headers -ContentType 'application/json' -Body $body -UseBasicParsing
Write-Host "change-password Status: $($response.StatusCode)"
Write-Host "change-password Content: $($response.Content)"