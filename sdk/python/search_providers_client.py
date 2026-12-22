"""Zero-dependency Python SDK for SEARCH PROVIDERS /v1 Free Search & Crawl Gateway."""

from __future__ import annotations

import json
import urllib.error
import urllib.request
from typing import Any, Dict, Optional


class SearchProvidersClient:
    def __init__(self, base_url: str, api_key: Optional[str] = None, timeout: int = 20) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.timeout = timeout

    def _request(self, path: str, method: str = "GET", payload: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        headers: Dict[str, str] = {}
        if self.api_key:
            headers["Authorization"] = f"Bearer {self.api_key}"
        data = None
        if payload is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(f"{self.base_url}{path}", data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="replace")
            try:
                msg = json.loads(raw).get("message", raw)
            except json.JSONDecodeError:
                msg = raw
            raise RuntimeError(f"HTTP {err.code}: {msg}") from err

    def health(self) -> Dict[str, Any]:
        return self._request("/v1/health")

    def providers(self) -> Dict[str, Any]:
        return self._request("/v1/providers")

    def quotas(self) -> Dict[str, Any]:
        return self._request("/v1/quotas")

    def usage(self) -> Dict[str, Any]:
        return self._request("/v1/usage")

    def free_tiers_catalog(self) -> Dict[str, Any]:
        return self._request("/v1/free-tiers/catalog")

    def free_tiers_monitor(self) -> Dict[str, Any]:
        return self._request("/v1/free-tiers/monitor")

    def open_api(self) -> Dict[str, Any]:
        return self._request("/v1/openapi.json")

    def search(self, query: str, options: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        return self._request("/v1/search", "POST", {"query": query, "options": options or {}})

    def scrape(self, url: str, **options: Any) -> Dict[str, Any]:
        return self._request("/v1/scrape", "POST", {"url": url, **options})

    def map(self, url: str, **options: Any) -> Dict[str, Any]:
        return self._request("/v1/map", "POST", {"url": url, **options})

    def crawl(self, url: str, **options: Any) -> Dict[str, Any]:
        return self._request("/v1/crawl", "POST", {"url": url, **options})

    def extract(self, **options: Any) -> Dict[str, Any]:
        return self._request("/v1/extract", "POST", options)
