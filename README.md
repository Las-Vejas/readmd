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
3. Edit any you like, then choose **open pull requests** or **push**. Each repo gets one commit with its README and two header images.

If a README changed on GitHub after you pulled it, readmd stops instead of overwriting it. Sending again while a readmd pull request is open adds a commit to it.

The token is sent only to GitHub. It is forgotten when you close the tab unless you choose to remember it, and is never included in a backup.

## Put a header in one repo by hand

- **Chrome or Edge:** choose **open repo folder**, edit, then **save**. This writes `README.md` and two images in `assets`.
- **Any browser:** choose **download images**, put both files in the repo's `assets` folder, then **copy markdown** and paste it at the top of the README.

The header sits between `readmd:start` and `readmd:end` comments, so saving again replaces only the header and keeps the text below it. After you change the theme, save or send each repo again to update its images.

Badges are loaded from [badgen.net](https://badgen.net) and only work for public GitHub repos.
