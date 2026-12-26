if ([string]::IsNullOrWhiteSpace($env:ADMIN_API_KEY)) {
    throw "Set ADMIN_API_KEY in the local environment before running this script."
}

$headers = @{ 
    "Authorization" = "Bearer $env:ADMIN_API_KEY"
    "Content-Type" = "application/json"
}

$accounts = @(
    @{ provider="duckduckgo"; accountName="DuckDuckGo Free" },
    @{ provider="rss"; accountName="RSS Free" },
    @{ provider="atom"; accountName="Atom Free" },
    @{ provider="sitemap"; accountName="Sitemap Free" },
    @{ provider="hackernews"; accountName="Hacker News Free" }
)

foreach ($acc in $accounts) {
    $body = @{
        provider = $acc.provider
        ownerId = "netaofreeroll"
        ownerName = "Netão Freeroll"
        ownerEmail = "netaofreeroll@gmail.com"
        accountName = $acc.accountName
        visibility = "SHARED"
        priority = 100
        rateLimit = 1
        allowedProjects = @("netaofreeroll")
        sharingAuthorized = $true
        zeroCostConfirmed = $true
    } | ConvertTo-Json -Depth 5
    
    $response = Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/admin/accounts" -Headers $headers -Body $body
    Write-Host "Created $($acc.provider): $($response.account.id)"
}