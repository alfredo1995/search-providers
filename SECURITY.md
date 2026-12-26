# Security policy

## Reporting vulnerabilities

If you discover a vulnerability, exposed credential, authentication bypass, SSRF issue or quota isolation failure, please report it privately to the repository maintainer. Use GitHub private vulnerability reporting from the [Security tab](https://github.com/alfredo1995/search-providers/security) if available, or contact the maintainer privately. Do not publish working credentials, exploit data or private user information in a public issue or pull request.

Include the affected version or commit, relevant affected component, a concise description of impact and safe reproduction steps. Use sanitized examples and test only systems you own or have explicit permission to test.

## Self-hosting guidance

- Generate your own strong administrative key, password, session secret and BYOK encryption key. Keep them outside Git and never reuse demonstration credentials.
- Use TLS, least privilege, per-consumer access keys and isolated storage.
- Respect free-tier limits and third-party service terms. Verify quotas and billing policy before activating any authenticated provider.
- Treat previously published credentials as potentially compromised. Revoke or rotate them at their issuing service before reuse. Removing a credential from the current branch does not remove it from the Git history, forks or cached copies.
