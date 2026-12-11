# Test venue availability
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/public/venues/royal-bengal-convention-center/availability?month=2026-12' -Method GET -UseBasicParsing
Write-Host "venue availability Status: $($response.StatusCode)"
Write-Host "venue availability Content: $($response.Content)"