$token = "43d6e63c3e7f1f4bb281d3ab32c364d9cb5a754521d6cf2a1aa46c149d03a2ab"
$body = @{
    token = $token
    password = "newpassword123"
    confirmPassword = "newpassword123"
} | ConvertTo-Json -Compress
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/reset-password' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
Write-Host "reset-password Status: $($response.StatusCode)"
Write-Host "reset-password Content: $($response.Content)"