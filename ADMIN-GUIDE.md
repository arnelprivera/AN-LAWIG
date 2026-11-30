# AN LAWIG – Admin dashboard guide

## How it works

- **URL:** `https://an-lawig.vercel.app/admin.html` (hosted on Vercel together with the public site).
- **Pages and API:** `admin.html` is the interface. Every action goes through Vercel serverless functions in `api/`
  (`/api/login`, `/api/logout`, `/api/session`, `/api/articles`). The server checks the signed session cookie on every request,
  so hiding or editing `admin.html` grants nothing.
- **Storage:** the GitHub repository is the database. Each save is one commit that updates
  `content/articles.json` (every article, drafts included), regenerates `js/data.js` (published articles only) and adds any
  uploaded pubmat to `assets/images/news/`. Vercel redeploys on each commit, so changes appear on the public site in about 1–2 minutes.
- **Drafts** never go into `js/data.js`, so they don't appear on the website. Because the GitHub repository is public, drafts *are*
  visible in `content/articles.json` on GitHub. Make the repository private if that matters (Vercel keeps deploying it).

## One-time setup (required before the dashboard works online)

1. **Admin password.** On your computer, in the project folder, run:
   ```
   node scripts/hash-password.js
   ```
   Type a new password (12+ characters). It prints `ADMIN_PASSWORD_HASH=…` and `SESSION_SECRET=…`.
   The password itself is never stored anywhere; keep it in your password manager.
2. **GitHub token.** GitHub → Settings → Developer settings → Fine-grained tokens → *Generate new token*.
   Repository access: **only** `arnelprivera/AN-LAWIG`. Permissions: **Contents: Read and write**. Pick an expiry date and remember to renew it.
3. **Vercel environment variables.** Vercel → project *an-lawig* → Settings → Environment Variables → add, for **Production**:

   | Name | Value |
   |---|---|
   | `ADMIN_PASSWORD_HASH` | from step 1 |
   | `SESSION_SECRET` | from step 1 |
   | `GITHUB_TOKEN` | from step 2 |
   | `GITHUB_REPO` | `arnelprivera/AN-LAWIG` |
   | `GITHUB_BRANCH` | `main` |

4. **Redeploy** (Deployments → latest → ⋯ → Redeploy) so the functions pick up the variables.

Until this is done, the login page shows which variables are missing. The public website works either way.

## Daily use

1. **Log in:** open `/admin.html`, enter the admin password. Sessions last 8 hours. Five wrong attempts lock that connection for 10 minutes.
2. **New article:** sidebar → *Bagong artikulo*.
   - *Pamagat* (headline), *Nilalaman* (body; leave one blank line between paragraphs), *Mga kredito* (one per line, e.g. “Ulat ni …”, “Mga larawang kuha ni …”).
   - *Kategorya*, *May-akda* (author), *Petsa* (date), optional *Seksyon/kicker* and *Pangyayari* (event; used by the filter chips on the homepage).
   - *Pubmat*: choose a JPG/PNG/WebP (up to 15 MB). It is resized in the browser to a 1600-px JPEG plus a 640-px thumbnail before upload.
   - *Caption*: optional. The generic “Pubmat ng AN LAWIG” is not shown on article pages; real captions are.
3. **Draft or publish:** set *Katayuan* to **Draft** (saved, not public) or **Nailathala** (public), then press the save button.
4. **Edit:** *Mga artikulo* → *I-edit*. Change fields and save. Choosing a new pubmat replaces the old one.
5. **Delete:** *Mga artikulo* → *Burahin* → confirm. (Old image files stay in the repository; the article is still in Git history.)
6. **Pampalakasan (sports):** choose the category *Pampalakasan* in the editor. Sports articles show at `/categories/sports.html` and in *Mga Babasahin → Pampalakasan*.
7. **Log out:** sidebar → *Mag-logout* (clears the session cookie on the server's instruction). Always log out on shared computers.

## Troubleshooting

| Problem | What to check |
|---|---|
| “Hindi pa naka-configure…” on the login page | One of the Vercel variables is missing; add it and redeploy. |
| “Maling password” | Wrong password. To reset, run `scripts/hash-password.js` again, replace `ADMIN_PASSWORD_HASH` in Vercel, redeploy. |
| “Hindi tinanggap ng GitHub ang GITHUB_TOKEN” | Token expired or revoked; create a new one and update `GITHUB_TOKEN`. |
| “Walang pahintulot…” | Token lacks *Contents: Read and write* on this repo, or `GITHUB_REPO`/`GITHUB_BRANCH` is wrong. |
| Saved but not on the site yet | Wait 1–2 minutes for the Vercel deployment; check Vercel → Deployments for a failed build. |
| Image missing | Re-upload the pubmat in the editor; check the file is a real image under 15 MB. |
| “Nag-expire ang session” | Log in again (8-hour limit). |

## Updating the website code

1. Edit files locally, preview with `node scripts/dev-server.js` (http://localhost:3000). Without `GITHUB_TOKEN` in `.env.local`,
   the local server saves straight to the files on your computer, which is handy for testing.
2. `git add …`, `git commit`, `git push` to `main`. Vercel deploys automatically; check the Deployments tab.
3. Never commit `.env`/`.env.local` files or tokens (they are in `.gitignore`).
