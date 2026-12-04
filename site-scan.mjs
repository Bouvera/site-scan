// site-scan: check a whole public website with one command.
// Broken links (lychee) and speed, accessibility, best-practice and SEO scores per page (unlighthouse), written to one plain report.
// Read-only: it only requests public pages, like any visitor. Nothing is uploaded anywhere.
// Usage: node site-scan.mjs https://example.com [--out <folder>] [--only links|speed] [--samples 1]
// Needs: Node 20 or later, Chrome, and lychee on your PATH (https://github.com/lycheeverse/lychee). unlighthouse is fetched through npx.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const site = args.find((a) => /^https?:\/\//.test(a));
const opt = (n, d = '') => { const i = args.indexOf(`--${n}`); return i > -1 ? args[i + 1] : d; };
if (!site) { console.error('Give the site address, for example https://example.com'); process.exit(2); }
const host = new URL(site).hostname.replace(/^www\./, '');
const out = resolve(opt('out', join('site-scan-out', host)));
const only = opt('only', '');
const samples = opt('samples', '1');
mkdirSync(out, { recursive: true });

function findLychee() {
  const local = join(process.env.LOCALAPPDATA || '', 'lychee', 'lychee.exe');
  for (const c of ['lychee', local]) {
    const r = spawnSync(c, ['--version'], { encoding: 'utf8' });
    if (r.status === 0) return c;
  }
  return null;
}

const lines = [`# Site scan: ${host}`, '', `Run ${new Date().toISOString().slice(0, 10)}. Address: ${site}`, ''];

if (only !== 'speed') {
  const ly = findLychee();
  if (!ly) {
    lines.push('## Links', '', 'lychee is not installed, so links were not checked. Install: download lychee-x86_64-pc-windows-msvc.zip from the lychee releases page and put lychee.exe in %LOCALAPPDATA%\\lychee.', '');
  } else {
    console.log('Checking links...');
    const jf = join(out, 'links.json');
    // exit code 2 means "some links failed", which is a result, not a crash.
    spawnSync(ly, ['--no-progress', '--max-concurrency', '8', '--timeout', '20', '--format', 'json', '--output', jf, site], { encoding: 'utf8' });
    try {
      const j = JSON.parse(readFileSync(jf, 'utf8'));
      const total = j.total ?? 0, ok = j.successful ?? 0, errs = j.errors ?? 0, excl = j.excludes ?? 0;
      lines.push('## Broken links', '', `Checked ${total} links (${ok} fine, ${errs} failed, ${excl} skipped).`, '');
      const map = j.error_map || {};
      // Added 2026-11-10 after a sample of 30 sites showed raw lychee errors are mostly false alarms: Google Maps, social
      // and share links answer 401/403/429/999 to any script, and email-protection, xmlrpc and wp-json paths are system
      // addresses, not pages. Those are listed apart as "could not check", not counted as broken.
      const notCheckable = (e) => {
        const code = Number(e.status?.code);
        return [401, 403, 429, 999].includes(code) || /\/cdn-cgi\/l\/email-protection|xmlrpc\.php|\/wp-json\/|\/oembed|\/feed\/?$/i.test(e.url) || /(getpocket|nextdoor|facebook|twitter|linkedin|instagram|pinterest|youtube|goo\.gl|maps\.google|google\.com\/maps|search\.google)\./i.test(e.url);
      };
      const dead = [], unchecked = [];
      for (const [page, list] of Object.entries(map)) for (const e of list) (notCheckable(e) ? unchecked : dead).push(`| ${page} | ${e.url} | ${e.status?.text || e.status?.code || 'failed'} |`);
      if (dead.length) lines.push(`### Dead links (${dead.length})`, '', '| Found on | Link | Result |', '|---|---|---|', ...dead, '');
      else lines.push('No dead links found.', '');
      if (unchecked.length) lines.push(`### Could not check (${unchecked.length})`, '', 'These answered with a block or are system addresses. They are probably fine. Open a few by hand.', '', '| Found on | Link | Result |', '|---|---|---|', ...unchecked, '');
    } catch { lines.push('## Broken links', '', 'The link check ran but its result could not be read. See links.json.', ''); }
  }
}

if (only !== 'links') {
  console.log('Scanning speed and quality page by page (about a minute for a small site)...');
  const r = spawnSync('npx', ['-y', 'unlighthouse-ci', '--site', site, '--samples', samples, '--build-static', '--output-path', join(out, 'speed-report')], { encoding: 'utf8', shell: true, timeout: 1500000 });
  const cj = join(out, 'speed-report', 'ci-result.json');
  if (existsSync(cj)) {
    const rows = JSON.parse(readFileSync(cj, 'utf8'));
    writeFileSync(join(out, 'speed.json'), JSON.stringify(rows, null, 1));
    const pct = (x) => (x == null ? '-' : Math.round(x * 100));
    lines.push('## Speed and quality by page', '', 'Scores out of 100, mobile, one test per page. Below 90 is marked. Scores move a few points between runs.', '', '| Page | Overall | Performance | Accessibility | Best practice | SEO |', '|---|---|---|---|---|---|');
    for (const x of rows) lines.push(`| ${x.path} | ${pct(x.score)} | ${pct(x.performance)}${x.performance < 0.9 ? ' (low)' : ''} | ${pct(x.accessibility)}${x.accessibility < 0.9 ? ' (low)' : ''} | ${pct(x['best-practices'])} | ${pct(x.seo)}${x.seo < 0.9 ? ' (low)' : ''} |`);
    lines.push('', `${rows.length} pages scanned. Open speed-report/index.html through a local server (npx sirv-cli speed-report) to see each page's detail.`, '');
  } else {
    lines.push('## Speed and quality by page', '', 'The speed scan did not produce a result. Last output:', '', '```', String(r.stdout || r.stderr || '').slice(-600), '```', '');
  }
}

writeFileSync(join(out, 'site-scan.md'), lines.join('\n'));
console.log('Wrote', join(out, 'site-scan.md'));
