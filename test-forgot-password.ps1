$body = '{"email":"owner@royalbengal.com"}'
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/forgot-password' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
Write-Host "forgot-password Status: $($response.StatusCode)"
Write-Host "forgot-password Content: $($response.Content)"