# Security Policy — Nusantara Pulse 3D

## Supported Versions

| Branch / Version | Supported |
| --- | --- |
| `main` (latest deployment) | Yes |
| Older commits / forks | No |

## Reporting a Vulnerability

Please **do not** report security vulnerabilities through public GitHub issues, pull requests, or discussions.

Report vulnerabilities privately using GitHub Security Advisories:

- **Report Privately:** https://github.com/my-system/nusantara-pulse/security/advisories/new
- **Preferred Languages:** Indonesian (`id`) and English (`en`)

### Scope

We welcome reports related to:
- Content Security Policy (CSP), Cross-Site Scripting (XSS), or clickjacking bypasses
- Server proxy & rate-limit issues under `/api/bps/*` (e.g., SSRF, secret exposure, cache poisoning)
- CSV/export formula injection or unsafe URL query handling
- High/Critical dependency vulnerabilities

### Response Targets

- **Initial acknowledgement:** Within 48 hours
- **Triage & severity assessment:** Within 5 business days
- **Remediation & advisory disclosure:** Coordinated once a verified patch is deployed to `main`
