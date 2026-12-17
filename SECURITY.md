# Security

## Reporting a problem

If you find a security problem with laynorthstudios.com, message us on WhatsApp:
https://wa.me/919903133664. Please don't post details in public until we have fixed it.
The same contact is published at `/.well-known/security.txt`.

## How the site is protected

- It is a static site: no forms, no login, no database and no server code.
- Every response carries strict security headers (`public/_headers`, mirrored in `vercel.json`):
  a Content-Security-Policy that only allows the site's own files (the one inline JSON-LD block is
  allowed by its SHA-256 hash, recomputed on every build), HSTS, no framing, no MIME sniffing,
  a strict referrer policy and a locked-down Permissions-Policy.
- No third-party scripts, styles, fonts, trackers or iframes. Fonts and media are self-hosted.
- The deployed folder (`dist/`) is checked on every build so it only contains site files.
- CI runs `npm ci`, the build, `npm audit` and a gitleaks secret scan on every pull request.
- Dependabot opens weekly update pull requests for npm packages and GitHub Actions.

## Keeping it that way

- Renew `public/.well-known/security.txt` before its `Expires` date, every year.
- Review and merge Dependabot pull requests when CI is green.
- Keep the CSP strict: never add `'unsafe-inline'` or `'unsafe-eval'` to `script-src`.
- Never commit keys, tokens or passwords. Rotate any that leak, then remove them.
