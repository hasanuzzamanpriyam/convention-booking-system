# Test rate limiting on login (5 requests per 15 min)

$i = 1
while ($i -le 7) {
    $body = @{
        email = "owner@royalbengal.com"
        password = "wrongpassword"
    } | ConvertTo-Json -Compress
    try {
        $response = Invoke-WebRequest -Uri 'http://localhost:3000/api/auth/login' -Method POST -ContentType 'application/json' -Body $body -UseBasicParsing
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