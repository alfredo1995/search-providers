$headers = @{ 
    "Authorization" = "Bearer dev-admin-key-12345678901234567890123456789012"
    "Content-Type" = "application/json"
}

$accounts = @(
    @{ provider="jina"; accountName="Jina Free" },
    @{ provider="contextdev"; accountName="Context.dev Free" },
    @{ provider="parallel"; accountName="Parallel Free" },
    @{ provider="youcom"; accountName="You.com Free" },
    @{ provider="browserbase"; accountName="Browserbase Free" },
    @{ provider="hasdata"; accountName="HasData Free" },
    @{ provider="crawl4ai"; accountName="Crawl4AI Free" },
    @{ provider="tinyfish"; accountName="TinyFish Free" },
    @{ provider="valyu"; accountName="Valyu Free" },
    @{ provider="socialcrawl"; accountName="SocialCrawl Free" },
    @{ provider="linkup"; accountName="Linkup Free" }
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