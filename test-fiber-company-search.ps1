# PowerShell test script for Fiber Company Search endpoint
# Make sure the server is running on port 3000 (or update the URL below)

$BaseUrl = "http://localhost:3000/api/fiber"

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Testing Fiber Company Search Endpoint" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Test 1: Basic company search with nameLike
Write-Host "Test 1: Basic company search with nameLike" -ForegroundColor Yellow
Write-Host "-------------------------------------------" -ForegroundColor Yellow
$body1 = @{
    apiKey = "sk_live_Oynwj-kgByVpVwU_"
    searchParams = @{
        nameLike = @{
            anyOf = @("hex")
        }
    }
    pageSize = 2
} | ConvertTo-Json -Depth 10

try {
    $response1 = Invoke-RestMethod -Uri "$BaseUrl/company-search" -Method POST -Body $body1 -ContentType "application/json"
    $response1 | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    $_.Exception.Response | Format-List
}
Write-Host ""
Write-Host ""

# Test 2: Company search with realData flag (bypass cache)
Write-Host "Test 2: Company search with realData=true (bypass cache)" -ForegroundColor Yellow
Write-Host "-------------------------------------------" -ForegroundColor Yellow
$body2 = @{
    apiKey = "sk_live_Oynwj-kgByVpVwU_"
    searchParams = @{
        nameLike = @{
            anyOf = @("hex")
        }
    }
    pageSize = 2
    realData = $true
} | ConvertTo-Json -Depth 10

try {
    $response2 = Invoke-RestMethod -Uri "$BaseUrl/company-search" -Method POST -Body $body2 -ContentType "application/json"
    $response2 | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    $_.Exception.Response | Format-List
}
Write-Host ""
Write-Host ""

# Test 3: Company search with different search params
Write-Host "Test 3: Company search with different search params" -ForegroundColor Yellow
Write-Host "-------------------------------------------" -ForegroundColor Yellow
$body3 = @{
    apiKey = "sk_live_Oynwj-kgByVpVwU_"
    searchParams = @{
        nameLike = @{
            anyOf = @("particle")
        }
    }
    pageSize = 5
} | ConvertTo-Json -Depth 10

try {
    $response3 = Invoke-RestMethod -Uri "$BaseUrl/company-search" -Method POST -Body $body3 -ContentType "application/json"
    $response3 | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    $_.Exception.Response | Format-List
}
Write-Host ""
Write-Host ""

# Test 4: Test cache - same request should return cached data
Write-Host "Test 4: Same request (should return cached data)" -ForegroundColor Yellow
Write-Host "-------------------------------------------" -ForegroundColor Yellow
$body4 = @{
    apiKey = "sk_live_Oynwj-kgByVpVwU_"
    searchParams = @{
        nameLike = @{
            anyOf = @("hex")
        }
    }
    pageSize = 2
} | ConvertTo-Json -Depth 10

try {
    $response4 = Invoke-RestMethod -Uri "$BaseUrl/company-search" -Method POST -Body $body4 -ContentType "application/json"
    $response4 | ConvertTo-Json -Depth 10
} catch {
    Write-Host "Error: $_" -ForegroundColor Red
    $_.Exception.Response | Format-List
}
Write-Host ""
Write-Host ""

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Testing Complete" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

