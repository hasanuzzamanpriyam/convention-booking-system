$body = @{
    email = "owner@royalbengal.com"
    password = "newpassword123"
} | ConvertTo-Json -Compress
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
Write-Host "login Status: $($response.StatusCode)"
Write-Host "login Content: $($response.Content)"