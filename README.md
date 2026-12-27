<!-- readmd:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme-header-dark.svg">
  <img src="assets/readme-header-light.svg" alt="readmd: A readme file beautifier" width="100%">
</picture>

<p>
  <img src="assets/readme-badge-typescript.svg" alt="TypeScript" height="28">
  <img src="assets/readme-badge-react.svg" alt="React" height="28">
  <img src="assets/readme-badge-vite.svg" alt="Vite" height="28">
  <img src="assets/readme-badge-cloudflareworkers.svg" alt="Cloudflare Workers" height="28">
</p>
<p>
  <a href="https://github.com/las-vejas/readmd/stargazers"><img src="https://flat.badgen.net/github/stars/las-vejas/readmd?labelColor=0E2A1E&#38;color=177A48" alt="stars"></a>
  <a href="https://github.com/las-vejas/readmd/commits"><img src="https://flat.badgen.net/github/last-commit/las-vejas/readmd?labelColor=0E2A1E&#38;color=177A48" alt="last commit"></a>
</p>
<p>
  <a href="https://readmd.vejas.zip"><b>readmd.vejas.zip</b></a> &nbsp;&nbsp;
  <a href="https://vejas.zip"><b>vejas.zip</b></a>
</p>
<!-- readmd:end -->

Writing a nice header for every README is tedious, and they never quite match. In readmd you design one theme, and every project gets a header in that style.

![The readmd editor, with a list of projects, the header settings and a live preview](assets/screenshot.png)

## What it does

- **One theme for everything.** Set the colors, typeface, pattern and layout once. Change them later and every project follows.
- **A pattern per project.** The artwork is drawn from the project's name, so your headers match without being identical.
- **Light and dark.** Each header comes in two versions, and GitHub shows the one that fits the reader's appearance.
- **Badges for 184 tools.** Languages, frameworks and apps, from Python to KiCad and Fusion 360, each in its own color.
- **The rest of the README too.** Edit the Markdown below the header with a live preview.

![Six headers for one project, each in a different preset](assets/presets.png)

## Get started

Open **[readmd.vejas.zip](https://readmd.vejas.zip)**, name your project and pick a theme. Then choose how to get the header into your repo:

| | How | Good for |
|---|---|---|
| **GitHub** | Sign in, pull your READMEs, then push or open pull requests | Many repos at once |
| **Local folder** | Choose **open repo folder**, then **save** (Chrome or Edge) | A repo you're working in |
| **By hand** | **download images**, unzip them into the repo, then **copy markdown** | Any browser |

The header sits between two `readmd` comments. Saving again replaces only what's between them and leaves your own text alone.

<details>
<summary><b>How sending to GitHub works</b></summary>

<br>

1. Choose **github**, sign in, then **choose repos** to pick which ones readmd can use. You can also use an access token with write access to contents and pull requests.
2. Select repos and choose **pull readmes**. Each one becomes a project. A title that only repeats the repo's name is removed, because the header shows it.
3. Edit any you like, then choose **open pull requests** or **push**.

Each repo gets one commit, with its README and images. If a README changed on GitHub after you pulled it, readmd stops instead of overwriting it. Sending again while a readmd pull request is open adds a commit to that pull request.

</details>

## Privacy

Projects and your theme stay in your browser, and **back up** saves them to a file. Your READMEs go straight between your browser and GitHub.

Signing in with GitHub passes through a small Cloudflare Worker ([`worker/index.ts`](worker/index.ts)), because GitHub requires a server for that step. It doesn't store or log anything: your sign-in is kept in a cookie in your browser that page scripts can't read, and **sign out** revokes it. If you use an access token instead, it is sent only to GitHub and forgotten when you close the tab unless you choose to remember it. Neither is ever part of a backup.

If you turn on the live GitHub badges, such as stars or license, those images load from [badgen.net](https://badgen.net) and only work for public repos.

[readmd.vejas.zip](https://readmd.vejas.zip) counts page views with [Umami](https://umami.is), running on my own server at `analytics.homeless.gay`. A page view includes the page address without anything after `?` or `#`, the site you came from, and your browser, language, screen size and country. It never includes your READMEs, repo names or sign-in. Copies you run yourself aren't counted.

## Run it yourself

```sh
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run build` | Builds the static site into `dist` |
| `npm run deploy` | Builds and deploys to Cloudflare. Change the name and domain in `wrangler.jsonc` first |
| `npm run tools` | Rebuilds the badge list after you edit `scripts/build-tools.mjs` |

Every push to `main` runs the tests and deploys. In a fork, add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as repository secrets for that to work.

**Sign in with GitHub** needs your own [GitHub App](https://github.com/settings/apps/new) with write access to contents and pull requests, and `/auth/callback` on your domain as its callback URL. Put its client ID and short name in `wrangler.jsonc`, then run `npx wrangler secret put GITHUB_CLIENT_SECRET`. Without it, and under `npm run dev`, readmd asks for an access token instead.

## License and credits

readmd is available under the [MIT license](LICENSE).

Icons come from [Simple Icons](https://simpleicons.org) (CC0) and [Devicon](https://devicon.dev) (MIT). Logos are trademarks of their owners. The interface is styled after [wack.club](https://wack.club).
