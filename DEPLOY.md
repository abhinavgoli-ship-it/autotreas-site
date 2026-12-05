# Deploying autotreas.com

Static site: plain HTML/CSS, no build step. Every file in this folder is served from the site root.

## Current state (5 Dec 2026)

| Item | Status |
|---|---|
| Registrar / DNS | Squarespace Domains (`nse1-4.squarespacedns.com`) |
| Website | **Live** on GitHub Pages: https://autotreas.com (Let's Encrypt certificate, HTTPS enforced; `www` and `http` redirect to `https://autotreas.com/`) |
| Repo | https://github.com/abhinavgoli-ship-it/autotreas-site (Pages from `main` / root) |
| Email | Google Workspace: MX `smtp.google.com`, SPF, DKIM (`google._domainkey`), DMARC `p=none` |

**Don't delete or change the Google Workspace records** (MX, the SPF TXT, `google._domainkey`, `_dmarc`) while editing DNS.

Lesson from setup: after changing DNS, GitHub's own resolver kept the old Squarespace records cached for the 4-hour TTL and refused to issue a certificate until they expired. If a certificate ever stalls, wait out the old TTL, then remove and re-add the custom domain in Settings → Pages.

---|---|
| Registrar / DNS | Squarespace Domains (`nse1-4.squarespacedns.com`) |
| Website | autotreas.com serves a Squarespace **"Coming Soon"** page. It must be replaced before applying to AWS Activate. |
| Email | Google Workspace: MX `smtp.google.com`, SPF and DKIM (`google._domainkey`) are in place. |
| DMARC | **Missing.** Add it (step 3). |

**Don't delete or change the Google Workspace records** (MX, the SPF TXT, `google._domainkey`) while editing DNS.

---

## 1. Put the site on GitHub Pages

1. Create a GitHub account (or use an existing one). This guide calls it `abhinavgoli-ship-it`.
2. Create a **public** repository named `autotreas-site`. Don't add a README.
3. Push this folder:
   ```bash
   cd ~/autotreas-site
   git remote add origin https://github.com/abhinavgoli-ship-it/autotreas-site.git
   git push -u origin main
   ```
   (GitHub asks for a personal access token as the password: Settings → Developer settings → Fine-grained tokens, with Contents read/write on this repo.)
4. In the repo: **Settings → Pages** → Source: *Deploy from a branch* → Branch `main`, folder `/ (root)` → Save.
5. Recommended, to prevent domain takeover: on the account, open **Settings → Pages → Add a domain**, enter `autotreas.com`, and add the TXT record it shows (`_github-pages-challenge-abhinavgoli-ship-it`) in Squarespace DNS.

## 2. Point the domain at GitHub (Squarespace DNS)

Squarespace: **Domains → autotreas.com → DNS → DNS Settings**.

1. If a Squarespace website is connected to the domain, disconnect it first (Domains → autotreas.com → Website → disconnect). Otherwise Squarespace keeps putting its records back.
2. Under **Squarespace Defaults**, delete the preset (four `A @` records to 198.x.x.x and `CNAME www → ext-sq.squarespace.com`). Leave the **Google Workspace** preset alone.
3. Add these custom records:

| Host | Type | Data |
|---|---|---|
| `@` | A | `185.199.108.153` |
| `@` | A | `185.199.109.153` |
| `@` | A | `185.199.110.153` |
| `@` | A | `185.199.111.153` |
| `@` | AAAA | `2606:50c0:8000::153` |
| `@` | AAAA | `2606:50c0:8001::153` |
| `@` | AAAA | `2606:50c0:8002::153` |
| `@` | AAAA | `2606:50c0:8003::153` |
| `www` | CNAME | `abhinavgoli-ship-it.github.io` |

4. In the repo's **Settings → Pages**, set Custom domain to `autotreas.com` (the `CNAME` file already contains it). When the DNS check passes, tick **Enforce HTTPS**. The certificate can take up to an hour.

## 3. Email: add DMARC

Add this record in the same Squarespace DNS screen:

| Host | Type | Data |
|---|---|---|
| `_dmarc` | TXT | `v=DMARC1; p=none; rua=mailto:abhinav.goli@autotreas.com` |

After a few weeks of clean reports, change `p=none` to `p=quarantine`.

Also confirm that **abhinav.goli@autotreas.com is a real mailbox** (or an alias) in Google Workspace Admin → Directory → Users. Send it a test email from another account, and reply to check that sending works too.

## 4. Verify

```bash
dig +short autotreas.com A          # four 185.199.x.153 addresses
dig +short www.autotreas.com        # abhinavgoli-ship-it.github.io → 185.199.x.153
dig +short autotreas.com MX         # still smtp.google.com
dig +short _dmarc.autotreas.com TXT
curl -sI https://autotreas.com | head -1          # HTTP/2 200
curl -sI https://www.autotreas.com | grep -i location   # redirects to https://autotreas.com/
curl -s  https://autotreas.com/nope -o /dev/null -w '%{http_code}\n'   # 404 (custom page)
```

Then check in a browser, including on a phone: every nav link, Privacy, Terms, the 404 page, and the contact form (it should open an email app with the details filled in).

## Updating the site

Edit the files, then `git commit -am "..." && git push`. GitHub Pages redeploys in about a minute.

---

## Later: AWS hosting (roadmap month 2)

- Private S3 bucket and CloudFront with Origin Access Control (no public bucket, no website endpoint).
- ACM certificate in **us-east-1** for `autotreas.com` and `www.autotreas.com`.
- Default root object `index.html`. Custom error responses: 403 and 404 → `/404.html` with response code 404.
- A CloudFront Function to redirect `www` → apex.
- DNS: either move the zone to Route 53 (change nameservers at Squarespace, recreating the Google Workspace MX/SPF/DKIM/DMARC records first), or keep Squarespace DNS and CNAME `www` to CloudFront. The apex needs an ALIAS record, which Squarespace doesn't support, so moving to Route 53 is the cleaner path.
- Terraform for all of the above; deploy with `aws s3 sync . s3://<bucket> --delete --exclude ".git/*" --exclude "DEPLOY.md" --exclude "CNAME"` and a CloudFront invalidation.
