$token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJjbXhndGhkeXMwMDA3MXV6MWE3Zmw2dmtpIiwib3JnYW5pemF0aW9uSWQiOiJjbXhndGhkd2EwMDAzMXV6MTMzcHFyYmRlIiwicm9sZSI6Ik9XTkVSIiwiZW1haWwiOiJvd25lckByb3lhbGJlbmdhbC5jb20iLCJuYW1lIjoiVGFyaXF1bCBJc2xhbSIsImlhdCI6MTc5Njg2MzI2NCwiZXhwIjoxNzk3NDY4MDY0fQ.pkbUckVw_6ix3E31k1vvi-vLMF-vJJmH01otzTK7nR8"
$headers = @{ Authorization = "Bearer $token" }
$response = Invoke-WebRequest -Uri 'http://localhost:3000/api/halls' -Method GET -Headers $headers -UseBasicParsing
Write-Host "Status: $($response.StatusCode)"
Write-Host "Content: $($response.Content)"