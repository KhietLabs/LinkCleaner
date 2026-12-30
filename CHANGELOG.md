# KhietLabs LinkCleaner releases

## [0.2.0](https://github.com/KhietLabs/LinkCleaner/releases/tag/v0.2.0) — Security & Anti-Phishing Edition

- **Phishing & Homograph Detection:** Local heuristic scanner detects IDN Punycode lookalike domains (`xn--`), deceptive embedded-TLD subdomains, direct executable/script payload URLs, raw IP hosts, non-standard ports, and unencrypted HTTP links.
- **Expanded Redirect & Tracker Coverage:** Unwraps Microsoft Outlook SafeLinks, Reddit, Steam, and Tumblr redirectors alongside Google/Facebook/YouTube; strips HubSpot, Marketo, LinkedIn, X/Twitter, and Yandex tracking parameters while preserving OAuth/SAML/AWS signed URLs.
- **Open Source Tree:** Full Manifest V3 ESM source (extension/) and automated unit test suite (
ode --test tests/clean.test.mjs).

## [0.1.1](https://github.com/KhietLabs/LinkCleaner/releases/tag/v0.1.1)

- Initial public release for desktop Chrome and Microsoft Edge (EN/VI).
