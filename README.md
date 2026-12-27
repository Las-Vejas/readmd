<!-- readmd:start -->
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/readme-header-dark.svg">
  <img src="assets/readme-header-light.svg" alt="readmd: README headers that all share one theme" width="100%">
</picture>
<!-- readmd:end -->

Write a project's name, tagline, badges and links, and readmd draws a header image for its README. The theme (colors, typeface, pattern, layout) is shared by every project, so changing it once restyles them all. Each project's pattern is generated from its name, so no two look the same.

## Run it

```sh
npm install
npm run dev
```

`npm test` runs the tests and `npm run build` writes a static site to `dist`. There is no server of its own: projects and the theme are kept in your browser. Use **back up** to save them to a file.

## Update your GitHub repos

1. Choose **github**, follow the link to create an access token, and paste it in. It needs write access to contents and pull requests.
2. Select repos and choose **pull readmes**. Each one becomes a project. A `# Title` that only repeats the repo's name is dropped, because the header shows it.
3. Edit any you like, then choose **open pull requests** or **push**. Each repo gets one commit with its README and its images.

If a README changed on GitHub after you pulled it, readmd stops instead of overwriting it. Sending again while a readmd pull request is open adds a commit to it.

The token is sent only to GitHub. It is forgotten when you close the tab unless you choose to remember it, and is never included in a backup.

## Put a header in one repo by hand

- **Chrome or Edge:** choose **open repo folder**, edit, then **save**. This writes `README.md` and its images in `assets`.
- **Any browser:** choose **download images**, unzip them into the repo, then **copy markdown** and paste it at the top of the README.

The header sits between `readmd:start` and `readmd:end` comments, so saving again replaces only the header and keeps the text below it. After you change the theme, save or send each repo again to update its images.

## Badges

**Built with** badges cover languages, frameworks and apps, from Python to KiCad and Fusion 360, each in its own color. They are drawn by readmd and saved in the repo's `assets` folder, so they work in private repos too. Under **theme for all** you can switch them to [shields.io](https://shields.io) instead, except for logos it lacks. To add a tool, edit `scripts/build-tools.mjs` and run `npm run tools`.

**Live GitHub badges** (stars, license and so on) are loaded from [badgen.net](https://badgen.net) and only work for public repos.

Icons come from [Simple Icons](https://simpleicons.org) (CC0) and [Devicon](https://devicon.dev) (MIT). Logos are trademarks of their owners.
