# site-scan

Check a whole public website with one command. Free, runs on your own computer, nothing is uploaded.

You get one plain report with two parts:

1. **Broken links.** Every link found, checked, with dead links listed apart from links that only block scripts (social sites, maps, share buttons), so you do not chase false alarms.
2. **Speed and quality, page by page.** Performance, accessibility, best-practice and SEO scores for every page, with anything under 90 marked.

## Use

    node site-scan.mjs https://example.com --out ./reports/example

Options: `--only links` or `--only speed`, `--samples N` (more tests per page, slower).

It writes `site-scan.md` (the summary), `links.json`, `speed.json` and a static `speed-report/` folder you can open with `npx sirv-cli speed-report`.

## What you need

- Node 20 or later and Chrome
- [lychee](https://github.com/lycheeverse/lychee) on your PATH (link checker, MIT or Apache)
- [unlighthouse](https://unlighthouse.dev), fetched automatically through `npx` on first run (MIT)

## Good manners

It only requests public pages, the way a visitor would. Run it on sites you own or have permission to check, and keep the request rate low on small hosts.

## Notes

Scores come from a single test per page and move a few points between runs. For a hard pass or fail gate, run it several times and take the median.

Made by [BreakGround Partners](https://breakgroundpartners.com), who build websites that get found and turn visits into enquiries. MIT licence.
