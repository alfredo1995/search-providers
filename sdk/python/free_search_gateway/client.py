"""Cliente Python para a API pública `/v1` do FREE SEARCH HUB.

Depende apenas da biblioteca padrão (``urllib``), então funciona em qualquer
runtime Python 3.9+. Espelha o SDK TypeScript ``createGatewayClient``.
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Mapping, Optional

_LOCAL_HOSTS = {"localhost", "127.0.0.1", "[::1]", "::1"}
_RETRY_STATUS = {429, 502, 503, 504}


class GatewayApiError(Exception):
    """Erro devolvido pela API `/v1` ou falha de transporte."""

    def __init__(self, status: int, response: Any, detail: str) -> None:
        super().__init__(detail)
        self.status = status
        self.response = response
        self.detail = detail


@dataclass(frozen=True)
class GatewayDocument:
    title: str
    url: str
    snippet: str
    source: str
    score: Optional[float] = None
    published_at: Optional[str] = None

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> "GatewayDocument":
        return cls(
            title=str(data.get("title", "")),
            url=str(data.get("url", "")),
            snippet=str(data.get("snippet", "")),
            source=str(data.get("source", "")),
            score=data.get("score"),
            published_at=data.get("published_at"),
        )


@dataclass(frozen=True)
class GatewaySearchResult:
    provider: str
    query: str
    results: List[GatewayDocument]
    total: int
    took_ms: int
    cached: bool
    cost: int = 0

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> "GatewaySearchResult":
        return cls(
            provider=str(data.get("provider", "")),
            query=str(data.get("query", "")),
            results=[GatewayDocument.from_dict(item) for item in data.get("results", [])],
            total=int(data.get("total", 0)),
            took_ms=int(data.get("took_ms", 0)),
            cached=bool(data.get("cached", False)),
            cost=int(data.get("cost", 0)),
        )


@dataclass(frozen=True)
class GatewayQuota:
    name: str
    remaining: Optional[int]
    limit: Optional[int]
    exhausted: bool
    renews_at: Optional[str]

    @classmethod
    def from_dict(cls, data: Mapping[str, Any]) -> "GatewayQuota":
        return cls(
            name=str(data.get("name", "")),
            remaining=data.get("remaining"),
            limit=data.get("limit"),
            exhausted=bool(data.get("exhausted", False)),
            renews_at=data.get("renews_at"),
        )


class FreeSearchGateway:
    """Cliente da API `/v1` (free-only, custo marginal zero)."""

    def __init__(
        self,
        base_url: str,
        api_key: Optional[str] = None,
        timeout_ms: int = 15000,
        retries: int = 2,
    ) -> None:
        parsed = urllib.parse.urlsplit(base_url)
        if parsed.username or parsed.password:
            raise ValueError("Não inclua credenciais na URL do gateway")
        if parsed.scheme != "https" and not (parsed.scheme == "http" and parsed.hostname in _LOCAL_HOSTS):
            raise ValueError("Use HTTPS para acessar o gateway")
        self._base = base_url.rstrip("/")
        self._api_key = api_key
        self._timeout = max(0.001, timeout_ms / 1000)
        self._retries = max(0, min(3, retries))

    # -- API pública -------------------------------------------------------

    def search(
        self,
        query: str,
        provider: str = "auto",
        max_results: int = 10,
        fallback: bool = True,
    ) -> GatewaySearchResult:
        body = {
            "query": query,
            "provider": provider,
            "strategy": "free-only",
            "max_cost": 0,
            "max_results": max_results,
            "fallback": fallback,
        }
        return GatewaySearchResult.from_dict(self._request("POST", "/search", body))

    def crawl(self, url: str, max_pages: int = 1, same_origin: bool = True, respect_robots: bool = True) -> Mapping[str, Any]:
        return self._request("POST", "/crawl", {
            "url": url, "max_pages": max_pages, "same_origin": same_origin, "respect_robots": respect_robots,
        })

    def scrape(self, url: str, fmt: str = "text", respect_robots: bool = True, timeout_ms: int = 12000) -> Mapping[str, Any]:
        return self._request("POST", "/scrape", {
            "url": url, "format": fmt, "respect_robots": respect_robots, "timeout_ms": timeout_ms,
        })

    def extract(self, url: str, max_links: int = 50, respect_robots: bool = True) -> Mapping[str, Any]:
        return self._request("POST", "/extract", {
            "url": url, "max_links": max_links, "respect_robots": respect_robots,
        })

    def map(self, url: str, limit: int = 200, respect_robots: bool = True) -> Mapping[str, Any]:
        return self._request("POST", "/map", {
            "url": url, "limit": limit, "respect_robots": respect_robots,
        })

    def providers(self) -> Mapping[str, Any]:
        return self._request("GET", "/providers")

    def quotas(self) -> List[GatewayQuota]:
        payload = self._request("GET", "/quotas")
        return [GatewayQuota.from_dict(item) for item in payload.get("providers", [])]

    def usage(self) -> Mapping[str, Any]:
        return self._request("GET", "/usage")

    def health(self) -> Mapping[str, Any]:
        return self._request("GET", "/health")

    def openapi(self) -> Mapping[str, Any]:
        return self._request("GET", "/openapi.json")

    # -- Transporte --------------------------------------------------------

    def _request(self, method: str, path: str, body: Optional[Mapping[str, Any]] = None,
                 params: Optional[Mapping[str, Any]] = None) -> Any:
        url = self._base + "/v1" + path
        if params:
            clean = {k: v for k, v in params.items() if v is not None}
            if clean:
                url += "?" + urllib.parse.urlencode(clean)

        headers = {"Accept": "application/json", "User-Agent": "free-search-gateway-python/1.0"}
        if self._api_key:
            headers["Authorization"] = f"Bearer {self._api_key}"
        data: Optional[bytes] = None
        if body is not None:
            data = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"

        for attempt in range(self._retries + 1):
            request = urllib.request.Request(url, data=data, headers=headers, method=method)
            try:
                with urllib.request.urlopen(request, timeout=self._timeout) as response:
                    raw = response.read().decode("utf-8")
                    return json.loads(raw) if raw else {}
            except urllib.error.HTTPError as error:
                payload = self._parse(error.read())
                if method != "GET" or attempt >= self._retries or error.code not in _RETRY_STATUS:
                    raise GatewayApiError(error.code, payload, self._message(payload, error.code)) from error
                wait = self._retry_after(error.headers.get("Retry-After"), attempt)
                time.sleep(wait)
            except (urllib.error.URLError, TimeoutError) as error:
                if method != "GET" or attempt >= self._retries:
                    raise GatewayApiError(0, None, f"Falha de rede: {error}") from error
                time.sleep(0.2 * (2 ** attempt))
        raise GatewayApiError(0, None, "Chamada esgotou as tentativas")

    @staticmethod
    def _parse(raw: bytes) -> Any:
        try:
            return json.loads(raw.decode("utf-8"))
        except (ValueError, UnicodeDecodeError):
            return None

    @staticmethod
    def _message(payload: Any, status: int) -> str:
        if isinstance(payload, Mapping) and isinstance(payload.get("message"), str):
            return payload["message"]
        return f"Gateway respondeu HTTP {status}"

    def _retry_after(self, header: Optional[str], attempt: int) -> float:
        if header:
            try:
                return max(0.0, float(header))
            except ValueError:
                pass
        return 0.2 * (2 ** attempt)


def to_documents(items: Iterable[Mapping[str, Any]]) -> List[GatewayDocument]:
    """Conveniência para converter uma lista de dicionários em documentos."""
    return [GatewayDocument.from_dict(item) for item in items]
