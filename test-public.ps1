# Test search-availability
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/public/search-availability?date=2026-12-15&shift=DAY' -Method GET -UseBasicParsing
Write-Host "search-availability Status: $($response.StatusCode)"
Write-Host "search-availability Content: $($response.Content)"

# Test venues with date
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/public/venues?date=2026-12-15&shift=DAY' -Method GET -UseBasicParsing
Write-Host "`nvenues?date= Status: $($response.StatusCode)"
Write-Host "venues?date= Content: $($response.Content)"