"""SDK Python do Free Search & Crawl Gateway (API pública `/v1`).

Consome a API `/v1` do FREE SEARCH HUB aproveitando apenas franquias gratuitas
(``strategy="free-only"``, ``max_cost=0``). Nenhum método dispara cobrança.

Uso::

    from free_search_gateway import FreeSearchGateway

    gateway = FreeSearchGateway("https://search-providers.ag7.workers.dev", api_key="fsh_...")
    response = gateway.search("melhores cafés em Recife")
    for item in response["results"]:
        print(item["title"], item["url"])
"""

from .client import (
    FreeSearchGateway,
    GatewayApiError,
    GatewayDocument,
    GatewayQuota,
    GatewaySearchResult,
)

__all__ = [
    "FreeSearchGateway",
    "GatewayApiError",
    "GatewayDocument",
    "GatewaySearchResult",
    "GatewayQuota",
]
__version__ = "1.0.0"
