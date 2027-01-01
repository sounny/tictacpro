const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const SITE = 'https://sounny.github.io/tictacpro/';

function read(name) {
    return fs.readFileSync(path.join(root, name), 'utf8');
}

function stripTags(html) {
    return html.replace(/<[^>]+>/g, '').trim();
}

// Game pages are every .html file in the repo root except the catalog itself.
const gameFiles = fs.readdirSync(root)
    .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html')
    .sort();

const indexHtml = read('index.html');
const indexLinks = [...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map(m => m[1]);

describe('Catalog integrity (index, README, sitemap)', function() {
    it('collects exactly 62 game variants', function() {
        assert.strictEqual(gameFiles.length, 62);
    });

    it('index.html links to every game exactly once, with no extras', function() {
        assert.strictEqual(indexLinks.length, 62);
        assert.strictEqual(new Set(indexLinks).size, 62, 'index links must be unique');
        assert.deepStrictEqual([...indexLinks].sort(), gameFiles);
    });

    it('every game page links back to index.html', function() {
        for (const file of gameFiles) {
            assert.ok(read(file).includes('href="index.html"'), `${file} must link back to index.html`);
        }
    });

    it('README names every game file and states the 62-variant count', function() {
        const readme = read('README.md');
        assert.ok(readme.includes('62'), 'README must state the variant count');
        for (const file of gameFiles) {
            assert.ok(readme.includes(file), `README must list ${file}`);
        }
    });

    it('AGENTS_IDEAS.md lists every variant as existing, in catalog order, and proposes none of them again', function() {
        // AGENTS_IDEAS.md is the backlog agents pick new variants from:
        // its Existing list must mirror the catalog exactly, or a later
        // run could rebuild a variant that already exists.
        const ideas = read('AGENTS_IDEAS.md');
        const cardNames = [...indexHtml.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]);
        assert.strictEqual(cardNames.length, 62);
        const existingSection = ideas.split('### Existing Variants (Reference)')[1];
        assert.ok(existingSection, 'AGENTS_IDEAS.md must have an Existing Variants section');
        const existing = [...existingSection.matchAll(/^\*\s+(.+)$/gm)].map(m => m[1].trim());
        assert.deepStrictEqual(existing, cardNames, 'the Existing list must name every catalog game, in catalog order');
        const backlog = ideas.split('### Existing Variants (Reference)')[0];
        for (const name of cardNames) {
            assert.ok(!backlog.includes(name), `AGENTS_IDEAS.md must not propose the existing variant ${name} again`);
        }
    });

    it('sitemap.xml lists the catalog root and every game page exactly once', function() {
        const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
        const expected = [SITE, ...gameFiles.map(file => SITE + file)].sort();
        assert.strictEqual(locs.length, 63);
        assert.deepStrictEqual([...locs].sort(), expected);
    });

    it('every sitemap entry carries a valid lastmod date not in the future', function() {
        const entries = [...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)];
        assert.strictEqual(entries.length, 63, 'every sitemap <url> must carry a <lastmod>');
        const today = new Date().toISOString().slice(0, 10);
        for (const [, loc, lastmod] of entries) {
            assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(lastmod), `${loc}: lastmod must be YYYY-MM-DD, got ${lastmod}`);
            assert.ok(!Number.isNaN(Date.parse(lastmod)), `${loc}: lastmod must be a real date`);
            assert.ok(lastmod <= today, `${loc}: lastmod ${lastmod} must not be in the future`);
            assert.ok(lastmod >= '2026-12-17', `${loc}: lastmod ${lastmod} is stale — every page last changed 2026-12-17`);
        }
    });

    it('every sitemap lastmod matches that page\'s last git commit date', function() {
        this.timeout(15000);
        const { execFileSync } = require('child_process');
        const entries = [...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)];
        assert.strictEqual(entries.length, 63, 'every sitemap <url> must carry a <lastmod>');
        // One git log pass over all history: the first date a file appears under is its last commit date.
        let log;
        try {
            log = execFileSync('git', ['log', '--format=%cs', '--name-only', '--', 'index.html', ...gameFiles], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        } catch (err) {
            return; // No git history available (e.g. a source tarball): the format/freshness guard above still applies.
        }
        const lastCommit = {};
        let currentDate = null;
        for (const line of log.split('\n')) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(line)) { currentDate = line; continue; }
            if (line && currentDate && !(line in lastCommit)) lastCommit[line] = currentDate;
        }
        for (const [, loc, lastmod] of entries) {
            const file = loc === SITE ? 'index.html' : loc.slice(SITE.length);
            const committed = lastCommit[file];
            if (!committed) continue; // File not tracked by git: nothing to compare against.
            assert.strictEqual(lastmod, committed, `${file}: sitemap lastmod ${lastmod} must equal its last commit date ${committed} — refresh sitemap.xml when a page changes`);
        }
    });

    it('every sitemap entry carries changefreq monthly and a priority (root 1.0, games 0.8)', function() {
        const entries = [...read('sitemap.xml').matchAll(/<url><loc>([^<]+)<\/loc><lastmod>[^<]+<\/lastmod><changefreq>([^<]+)<\/changefreq><priority>([^<]+)<\/priority><\/url>/g)];
        assert.strictEqual(entries.length, 63, 'every sitemap <url> must carry changefreq and priority after lastmod');
        for (const [, loc, changefreq, priority] of entries) {
            assert.strictEqual(changefreq, 'monthly', `${loc}: changefreq must be monthly`);
            assert.strictEqual(priority, loc === SITE ? '1.0' : '0.8', `${loc}: priority must be ${loc === SITE ? '1.0' : '0.8'}`);
        }
    });

    it('every game page canonical URL matches its sitemap URL', function() {
        for (const file of gameFiles) {
            const match = read(file).match(/<link rel="canonical" href="([^"]+)">/);
            assert.ok(match, `${file} must carry a canonical link`);
            assert.strictEqual(match[1], SITE + file, `${file} canonical must match the sitemap`);
        }
    });

    it('every game page title matches its H1', function() {
        for (const file of gameFiles) {
            const html = read(file);
            const title = stripTags(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
            const h1 = stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]);
            assert.strictEqual(title, h1, `${file}: <title> and <h1> must agree`);
        }
    });

    it('every game page has a meta description and a live status region', function() {
        for (const file of gameFiles) {
            const html = read(file);
            assert.ok(/<meta name="description" content="[^"]+"/.test(html), `${file} must have a meta description`);
            assert.ok(html.includes('role="status"'), `${file} must have a role="status" live region`);
        }
    });

    it('every game page has exactly one main, header and footer landmark', function() {
        for (const file of gameFiles) {
            const html = read(file);
            for (const tag of ['main', 'header', 'footer']) {
                const count = (html.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length;
                assert.strictEqual(count, 1, `${file} must have exactly one <${tag}>`);
            }
        }
    });

    it('there is one test file per variant (62 suites), plus the catalog suites', function() {
        // catalog.test.js guards cross-page consistency and
        // catalog-search.test.js covers the index search and
        // keyboard-nav.test.js the shared board keys, and
        // play-again.test.js the end-game modal button; every
        // other suite is one variant's game logic.
        const nonVariant = ['catalog.test.js', 'catalog-search.test.js', 'catalog-clear.test.js', 'catalog-clear-count.test.js', 'catalog-favorites.test.js', 'catalog-favorites-count.test.js', 'catalog-favorites-disable.test.js', 'catalog-random-count.test.js', 'catalog-play-first.test.js', 'catalog-sort-category.test.js', 'catalog-sort-shuffle.test.js', 'catalog-search-category.test.js', 'catalog-category-badge.test.js', 'catalog-view.test.js', 'catalog-view-keyboard.test.js', 'catalog-favorites-keyboard.test.js', 'catalog-random-keyboard.test.js', 'catalog-clear-keyboard.test.js', 'catalog-playfirst-keyboard.test.js', 'catalog-sort-keyboard.test.js', 'catalog-category-keyboard.test.js', 'catalog-first-keyboard.test.js', 'catalog-last-keyboard.test.js', 'catalog-viewjump-keyboard.test.js', 'catalog-favoritesjump-keyboard.test.js', 'catalog-randomjump-keyboard.test.js', 'catalog-playfirstjump-keyboard.test.js', 'catalog-clearjump-keyboard.test.js', 'catalog-favoritejump-keyboard.test.js', 'catalog-favoritelastjump-keyboard.test.js', 'catalog-upvotejump-keyboard.test.js', 'catalog-keyshortcuts.test.js', 'catalog-focus.test.js', 'catalog-forcedcolors.test.js', 'catalog-print.test.js', 'game-print.test.js', 'game-print-aux.test.js', 'game-print-cells.test.js', 'game-print-accents.test.js', 'game-print-winning.test.js', 'game-print-states.test.js', 'game-print-boards.test.js', 'game-board-description.test.js', 'game-head-prevnext.test.js', 'game-forcedcolors-winning.test.js', 'game-forcedcolors-states.test.js', 'game-forcedcolors-blocked.test.js', 'game-forcedcolors-heading.test.js', 'catalog-forcedcolors-heading.test.js', 'game-forcedcolors-activeboard.test.js', 'game-contrast.test.js', 'game-tap.test.js', 'game-overscroll.test.js', 'game-touch-callout.test.js', 'game-user-select.test.js', 'game-font-smoothing.test.js', 'game-text-rendering.test.js', 'game-scrollbar-gutter.test.js', 'game-font-kerning.test.js', 'game-font-optical-sizing.test.js', 'game-font-variant-numeric.test.js', 'game-accent-color.test.js', 'game-caret-color.test.js', 'game-scrollbar-color.test.js', 'game-scrollbar-width.test.js', 'game-scroll-behavior.test.js', 'game-overflow-wrap.test.js', 'game-hyphens.test.js', 'game-text-wrap.test.js', 'game-font-variant-ligatures.test.js', 'game-text-decoration-skip-ink.test.js', 'game-text-underline-offset.test.js', 'game-text-decoration-thickness.test.js', 'game-text-decoration-style.test.js', 'game-text-decoration-color.test.js', 'game-line-height.test.js', 'game-letter-spacing.test.js', 'catalog-forcedcolors-pressed.test.js', 'catalog-upvotes.test.js', 'game-forcedcolors-swap.test.js', 'game-decay-winning.test.js', 'game-decay-lastmove.test.js', 'game-duel-lastmove.test.js', 'game-eclipse-lastmove.test.js', 'game-flip-lastmove.test.js', 'game-fog-lastmove.test.js', 'game-freeze-lastmove.test.js', 'game-hex-lastmove.test.js', 'game-knight-lastmove.test.js', 'game-loot-lastmove.test.js', 'game-mirror-lastmove.test.js', 'game-siege-lastmove.test.js', 'game-classic-lastmove.test.js', 'game-core-lastmove.test.js', 'game-misere-lastmove.test.js', 'game-two-lastmove.test.js', 'game-corners-lastmove.test.js', 'game-four-lastmove.test.js', 'game-five-lastmove.test.js', 'game-gravity-lastmove.test.js', 'game-ban-lastmove.test.js', 'game-dice-lastmove.test.js', 'game-double-lastmove.test.js', 'game-score-lastmove.test.js', 'game-pass-lastmove.test.js', 'game-poison-lastmove.test.js', 'game-stealth-lastmove.test.js', 'game-numerical-lastmove.test.js', 'game-orbit-lastmove.test.js', 'game-portal-lastmove.test.js', 'game-push-lastmove.test.js', 'game-toroid-lastmove.test.js', 'game-shrink-lastmove.test.js', 'game-slide-lastmove.test.js', 'game-spin-lastmove.test.js', 'game-steal-lastmove.test.js', 'game-trio-lastmove.test.js', 'game-trivia-lastmove.test.js', 'game-twin-lastmove.test.js', 'game-ultimate-lastmove.test.js', 'game-wild-lastmove.test.js', 'game-wind-lastmove.test.js', 'game-time-lastmove.test.js', 'game-bomb-lastmove.test.js', 'game-adjacent-lastmove.test.js', 'game-blind-lastmove.test.js', 'game-blitz-lastmove.test.js', 'game-capture-lastmove.test.js', 'game-chaos-lastmove.test.js', 'game-chain-lastmove.test.js', 'game-rook-lastmove.test.js', 'game-bridge-lastmove.test.js', 'game-bishop-lastmove.test.js', 'game-camel-lastmove.test.js', 'game-threed-lastmove.test.js', 'game-threedpro-lastmove.test.js', 'game-domino-lastmove.test.js', 'game-echo-lastmove.test.js', 'game-tsunami-warning.test.js', 'game-tsunami-lastmove.test.js', 'game-swap-lastmove.test.js', 'game-stack-lastmove.test.js', 'game-teleport-lastmove.test.js', 'game-quantum-lastmove.test.js', 'readme-count.test.js', 'catalog-description-count.test.js', 'notfound.test.js', 'opensearch.test.js', 'keyboard-nav.test.js', 'keyboard-reset.test.js', 'keyboard-mode.test.js', 'keyboard-home.test.js', 'keyboard-prevnext.test.js', 'keyboard-hints.test.js', 'play-again.test.js', 'game-modal-focus.test.js', 'game-modal-trap.test.js', 'winning-highlight.test.js'];
        const all = fs.readdirSync(path.join(root, 'tests')).filter(name => name.endsWith('.test.js'));
        for (const name of nonVariant) {
            assert.ok(all.includes(name), `tests/${name} must exist`);
        }
        assert.strictEqual(all.filter(name => !nonVariant.includes(name)).length, 62);
    });

    it('404.html is a branded not-found page that links home and stays out of the sitemap', function() {
        assert.ok(fs.existsSync(path.join(root, '404.html')), '404.html must exist for GitHub Pages');
        const html = read('404.html');
        assert.ok(html.includes('<title>Page Not Found - Tic Tac Pro</title>'), '404 title required');
        assert.ok(html.includes('<meta name="robots" content="noindex, follow">'), '404 must be noindex');
        assert.ok(html.includes('<meta name="rating" content="general">'), '404 must carry the shared rating meta');
        assert.ok(html.includes('href="index.html"'), '404 must link back to index.html');
        assert.ok(html.includes('href="style.css"'), '404 must use the shared style.css');
        assert.ok(!read('sitemap.xml').includes('404.html'), '404 must not be in the sitemap');
        assert.ok(!indexLinks.includes('404.html'), '404 must not be a catalog card');
    });

    it('404.html carries the shared head, landmarks and social card, minus its intentional exclusions', function() {
        // 404.html is not part of allFiles (index + games), so the polish guards
        // below do not cover it — it drifted three times before (rating meta,
        // license link, shortcut icon each needed a separate fix-up run).
        const html = read('404.html');
        assert.ok(html.includes('<html lang="en" dir="ltr">'), '404: <html lang="en" dir="ltr"> required');
        assert.ok(/<meta charset="[^"]+">/.test(html), '404: charset required');
        assert.ok(/<meta name="viewport" content="[^"]+"/.test(html), '404: viewport required');
        assert.ok(html.includes('<meta name="theme-color" content="#0f172a">'), '404: theme-color required');
        for (const needle of [
            '<meta name="referrer" content="strict-origin-when-cross-origin">',
            '<meta name="author" content="Sounny">',
            '<meta name="color-scheme" content="dark">',
            '<meta name="format-detection" content="telephone=no">',
            '<meta name="msapplication-TileColor" content="#0f172a">',
            '<meta name="msapplication-config" content="browserconfig.xml">',
            '<meta name="msapplication-TileImage" content="mstile-150x150.png">',
            '<meta name="application-name" content="Tic Tac Pro">',
            '<meta name="apple-mobile-web-app-title" content="Tic Tac Pro">',
            '<meta name="mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
            '<meta property="og:site_name" content="Tic Tac Pro">',
            '<meta property="og:locale" content="en_US">',
            '<meta property="og:type" content="website">',
            '<meta name="twitter:card" content="summary_large_image">',
            '<meta name="twitter:domain" content="sounny.github.io">',
            '<meta name="twitter:site" content="@sounny">',
            '<meta name="twitter:creator" content="@sounny">',
            '<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,',
            '<link rel="shortcut icon" href="favicon.ico">',
            '<link rel="icon" type="image/png" sizes="16x16" href="icon-16.png">',
            '<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">',
            '<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">',
            '<link rel="icon" type="image/png" sizes="512x512" href="icon-512.png">',
            '<link rel="manifest" href="manifest.webmanifest">',
            '<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">',
            '<link rel="mask-icon" href="mask-icon.svg" color="#0f172a">',
            `<link rel="sitemap" type="application/xml" title="Sitemap" href="${SITE}sitemap.xml">`,
            '<link rel="author" type="text/plain" href="humans.txt">',
        ]) {
            assert.ok(html.includes(needle), `404: missing ${needle}`);
        }
        assert.ok(/<meta name="description" content="[^"]+"/.test(html), '404: meta description required');
        assert.ok(/<meta name="keywords" content="[^"]+"/.test(html), '404: meta keywords required');
        // With no canonical of its own, every URL meta on 404 points at the catalog root.
        for (const needle of [
            `<meta property="og:url" content="${SITE}">`,
            `<meta name="twitter:url" content="${SITE}">`,
            `<meta name="msapplication-starturl" content="${SITE}">`,
        ]) {
            assert.ok(html.includes(needle), `404: missing ${needle}`);
        }
        // Social card must match its own title and description, like every other page.
        const title = stripTags(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
        const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
        const imageUrl = SITE + 'og-image.png';
        const imageAlt = 'Tic Tac Pro — 62 tic tac toe variants in your browser';
        for (const needle of [
            `<meta property="og:title" content="${title}">`,
            `<meta name="twitter:title" content="${title}">`,
            `<meta property="og:description" content="${description}">`,
            `<meta name="twitter:description" content="${description}">`,
            `<meta property="og:image" content="${imageUrl}">`,
            `<meta property="og:image:secure_url" content="${imageUrl}">`,
            '<meta property="og:image:type" content="image/png">',
            '<meta property="og:image:width" content="1200">',
            '<meta property="og:image:height" content="630">',
            `<meta property="og:image:alt" content="${imageAlt}">`,
            `<meta name="twitter:image" content="${imageUrl}">`,
            `<meta name="twitter:image:alt" content="${imageAlt}">`,
        ]) {
            assert.ok(html.includes(needle), `404: missing ${needle}`);
        }
        const pre = [...html.matchAll(/rel="preconnect" href="([^"]+)"/g)].map(m => m[1]).sort();
        const dns = [...html.matchAll(/rel="dns-prefetch" href="([^"]+)"/g)].map(m => m[1]).sort();
        assert.ok(pre.length > 0, '404: at least one preconnect required');
        assert.deepStrictEqual(dns, pre, '404: dns-prefetch hrefs must match preconnect hrefs');
        for (const tag of ['main', 'header', 'footer']) {
            const count = (html.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length;
            assert.strictEqual(count, 1, `404 must have exactly one <${tag}>`);
        }
        assert.ok(html.includes('href="#main-content"'), '404: skip link must target #main-content');
        assert.ok(html.includes('id="main-content"'), '404: skip-link target #main-content must exist');
        // Intentional exclusions for a noindex error page — they must stay excluded.
        assert.ok(!html.includes('rel="canonical"'), '404 must not carry a canonical link');
        assert.ok(!html.includes('hreflang'), '404 must not carry hreflang alternates');
        assert.ok(!html.includes('application/ld+json'), '404 must not carry JSON-LD');
    });
});

describe('Polish consistency (head, accessibility, PWA)', function() {
    const allFiles = ['index.html', ...gameFiles];

    function canonicalOf(html) {
        const match = html.match(/<link rel="canonical" href="([^"]+)">/);
        assert.ok(match, 'page must carry a canonical link');
        return match[1];
    }

    it('every page declares lang/dir, charset, viewport and the slate theme colour', function() {
        for (const file of allFiles) {
            const html = read(file);
            assert.ok(html.includes('<html lang="en" dir="ltr">'), `${file}: <html lang="en" dir="ltr"> required`);
            assert.ok(/<meta charset="[^"]+">/.test(html), `${file}: charset required`);
            assert.ok(/<meta name="viewport" content="[^"]+"/.test(html), `${file}: viewport required`);
            assert.ok(html.includes('<meta name="theme-color" content="#0f172a">'), `${file}: theme-color required`);
        }
    });

    it('every page canonical matches its og:url and hreflang alternates', function() {
        for (const file of allFiles) {
            const html = read(file);
            const canonical = canonicalOf(html);
            assert.ok(html.includes(`<meta property="og:url" content="${canonical}">`), `${file}: og:url must equal canonical`);
            assert.ok(html.includes(`hreflang="en" href="${canonical}"`), `${file}: hreflang="en" must point at canonical`);
            assert.ok(html.includes(`hreflang="x-default" href="${canonical}"`), `${file}: hreflang="x-default" must point at canonical`);
        }
    });

    it('every page links the sitemap and it matches the robots.txt Sitemap line', function() {
        const sitemapUrl = SITE + 'sitemap.xml';
        for (const file of allFiles) {
            const html = read(file);
            assert.ok(
                html.includes(`<link rel="sitemap" type="application/xml" title="Sitemap" href="${sitemapUrl}">`),
                `${file}: sitemap link must point at ${sitemapUrl}`
            );
        }
        assert.ok(read('robots.txt').includes(`Sitemap: ${sitemapUrl}`), 'robots.txt Sitemap line must match the sitemap link');
        assert.ok(fs.existsSync(path.join(root, 'sitemap.xml')), 'sitemap.xml must exist');
    });

    it('robots.txt allows every crawler and points only at the canonical sitemap', function() {
        // robots.txt was previously guarded only for its Sitemap line; its
        // allow rules must match the index,follow meta on every page, or a
        // stray Disallow could silently de-index the collection.
        const text = read('robots.txt');
        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        assert.deepStrictEqual(lines, [
            'User-agent: *',
            'Allow: /',
            `Sitemap: ${SITE}sitemap.xml`,
        ], 'robots.txt must allow all crawlers and point only at the canonical sitemap');
        assert.ok(!/^Disallow:/mi.test(text), 'robots.txt must not carry any Disallow rule');
        assert.strictEqual((text.match(/^Sitemap:/gm) || []).length, 1, 'robots.txt must carry exactly one Sitemap line');
    });

    it('every page dns-prefetch set matches its preconnect set', function() {
        for (const file of allFiles) {
            const html = read(file);
            const pre = [...html.matchAll(/rel="preconnect" href="([^"]+)"/g)].map(m => m[1]).sort();
            const dns = [...html.matchAll(/rel="dns-prefetch" href="([^"]+)"/g)].map(m => m[1]).sort();
            assert.ok(pre.length > 0, `${file}: at least one preconnect required`);
            assert.deepStrictEqual(dns, pre, `${file}: dns-prefetch hrefs must match preconnect hrefs`);
        }
    });

    it('every page carries favicon, manifest, touch icon, description and keywords', function() {
        for (const file of allFiles) {
            const html = read(file);
            assert.ok(html.includes('rel="icon"'), `${file}: favicon required`);
            assert.ok(html.includes('<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,'), `${file}: scalable SVG favicon with type/sizes required`);
            assert.ok(html.includes('<link rel="shortcut icon" href="favicon.ico">'), `${file}: shortcut icon link to favicon.ico required`);
            assert.ok(html.includes('<link rel="icon" type="image/png" sizes="16x16" href="icon-16.png">'), `${file}: 16px PNG icon required`);
            assert.ok(html.includes('<link rel="icon" type="image/png" sizes="32x32" href="icon-32.png">'), `${file}: 32px PNG icon required`);
            assert.ok(html.includes('<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">'), `${file}: 192px PNG icon required`);
            assert.ok(html.includes('<link rel="icon" type="image/png" sizes="512x512" href="icon-512.png">'), `${file}: 512px PNG icon required`);
            assert.ok(html.includes('<link rel="manifest" href="manifest.webmanifest">'), `${file}: manifest link required`);
            assert.ok(html.includes('<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">'), `${file}: 180x180 apple-touch-icon required`);
            assert.ok(html.includes('<link rel="mask-icon" href="mask-icon.svg" color="#0f172a">'), `${file}: Safari mask-icon required`);
            assert.ok(/<meta name="description" content="[^"]+"/.test(html), `${file}: meta description required`);
            assert.ok(/<meta name="keywords" content="[^"]+"/.test(html), `${file}: meta keywords required`);
        }
    });

    it('every game page has a working skip link and a noscript notice', function() {
        for (const file of gameFiles) {
            const html = read(file);
            assert.ok(html.includes('href="#main-content"'), `${file}: skip link must target #main-content`);
            assert.ok(html.includes('id="main-content"'), `${file}: skip-link target #main-content must exist`);
            assert.ok(html.includes('<noscript'), `${file}: noscript notice required`);
        }
        assert.ok(indexHtml.includes('href="#main-content"'), 'index.html: skip link must target #main-content');
        assert.ok(indexHtml.includes('id="main-content"'), 'index.html: skip-link target must exist');
    });

    it('every game page style block carries reduced-motion, print, forced-colors, prefers-contrast, selection, focus-visible, mobile tap, overscroll, touch-callout, user-select, font-smoothing, text-rendering, scrollbar-gutter, font-kerning, font-optical-sizing, font-variant-numeric, accent-color, caret-color, scrollbar-color, scrollbar-width, scroll-behavior, overflow-wrap, hyphens, text-wrap, font-variant-ligatures, text-decoration-skip-ink, text-underline-offset, text-decoration-thickness, text-decoration-style, text-decoration-color, line-height and letter-spacing rules', function() {
        for (const file of gameFiles) {
            const html = read(file);
            for (const needle of ['prefers-reduced-motion', '@media print', 'forced-colors', 'prefers-contrast', '::selection', ':focus-visible', ':root { color-scheme: dark; }', '-webkit-tap-highlight-color: transparent', 'text-size-adjust: 100%', 'overscroll-behavior: none', '-webkit-touch-callout: none', '-webkit-user-select: none', 'user-select: none', '-webkit-font-smoothing: antialiased', '-moz-osx-font-smoothing: grayscale', 'text-rendering: optimizeLegibility', 'scrollbar-gutter: stable', 'font-kerning: normal', 'font-optical-sizing: auto', 'font-variant-numeric: tabular-nums', 'accent-color: #38bdf8', 'caret-color: #38bdf8', 'scrollbar-color: #38bdf8 #0f172a', 'scrollbar-width: thin', 'scroll-behavior: smooth', 'overflow-wrap: break-word', 'hyphens: auto', 'text-wrap: pretty', 'font-variant-ligatures: common-ligatures', 'text-decoration-skip-ink: auto', 'text-underline-offset: 3px', 'text-decoration-thickness: 2px', 'text-decoration-style: solid', 'text-decoration-color: #38bdf8', 'line-height: 1.5', 'letter-spacing: normal']) {
                assert.ok(html.includes(needle), `${file}: style must include ${needle}`);
            }
        }
        const css = read('style.css');
        for (const needle of ['prefers-reduced-motion', '@media print', 'forced-colors', 'prefers-contrast', '::selection', ':focus-visible', 'color-scheme: dark', '-webkit-tap-highlight-color: transparent', 'text-size-adjust: 100%', 'overscroll-behavior: none', '-webkit-touch-callout: none', '-webkit-user-select: none', 'user-select: none', '-webkit-font-smoothing: antialiased', '-moz-osx-font-smoothing: grayscale', 'text-rendering: optimizeLegibility', 'scrollbar-gutter: stable', 'font-kerning: normal', 'font-optical-sizing: auto', 'font-variant-numeric: tabular-nums', 'accent-color: #38bdf8', 'caret-color: #38bdf8', 'scrollbar-color: #38bdf8 #0f172a', 'scrollbar-width: thin', 'scroll-behavior: smooth', 'overflow-wrap: break-word', 'hyphens: auto', 'text-wrap: pretty', 'font-variant-ligatures: common-ligatures', 'text-decoration-skip-ink: auto', 'text-underline-offset: 3px', 'text-decoration-thickness: 2px', 'text-decoration-style: solid', 'text-decoration-color: #38bdf8', 'line-height: 1.5', 'letter-spacing: normal']) {
            assert.ok(css.includes(needle), `style.css (index.html): must include ${needle}`);
        }
    });

    it('every static game-page button is type="button" and board/controls groups are labelled', function() {
        for (const file of gameFiles) {
            const html = read(file);
            for (const button of html.match(/<button[^>]*>/g) || []) {
                assert.ok(button.includes('type="button"'), `${file}: button must be type="button": ${button}`);
            }
            assert.ok(html.includes('aria-label="Game board'), `${file}: board group label required`);
            assert.ok(html.includes('aria-label="Game controls"'), `${file}: controls group label required`);
        }
    });

    it('every page JSON-LD parses and its url matches the canonical URL', function() {
        for (const file of allFiles) {
            const html = read(file);
            const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
            assert.strictEqual(scripts.length, 1, `${file}: exactly one JSON-LD script required`);
            const data = JSON.parse(scripts[0][1]);
            assert.strictEqual(data.url, canonicalOf(html), `${file}: JSON-LD url must equal canonical`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.mainEntity.itemListElement.length, 62, 'index JSON-LD ItemList must list all 62 variants');
    });

    it('every page JSON-LD declares inLanguage en and author Sounny', function() {
        // The structured data named neither the content language nor
        // the author, though both are declared everywhere else: every
        // page is lang="en" with a Sounny author meta, the manifest
        // lang is en, and humans.txt credits Creator: Sounny.
        for (const file of allFiles) {
            const html = read(file);
            const scripts = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
            assert.strictEqual(scripts.length, 1, `${file}: exactly one JSON-LD script required`);
            const data = JSON.parse(scripts[0][1]);
            assert.strictEqual(data.inLanguage, 'en', `${file}: JSON-LD inLanguage must be en`);
            assert.deepStrictEqual(data.author, { '@type': 'Person', name: 'Sounny' },
                `${file}: JSON-LD author must be the Person Sounny`);
            assert.ok(html.includes('<html lang="en"'), `${file}: page lang must back the JSON-LD inLanguage`);
            assert.ok(html.includes('<meta name="author" content="Sounny">'),
                `${file}: author meta must back the JSON-LD author`);
        }
    });

    it('every page JSON-LD declares publisher Sounny', function() {
        // The structured data named the author but never the publisher,
        // though the site is published by the same person: humans.txt
        // credits Creator: Sounny, opensearch.xml names Developer
        // Sounny, and every page carries the Sounny author meta.
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.publisher, { '@type': 'Person', name: 'Sounny' },
                `${file}: JSON-LD publisher must be the Person Sounny`);
            assert.deepStrictEqual(data.publisher, data.author,
                `${file}: JSON-LD publisher must match the author`);
        }
    });

    it('every page JSON-LD declares copyrightHolder Sounny', function() {
        // The structured data named the author and publisher but never
        // the copyright holder, though the repo's LICENSE file states
        // "Copyright (c) 2025-2026 Sounny" and the OpenSearch
        // Attribution already credits the same person.
        const licenseText = read('LICENSE');
        assert.ok(licenseText.includes('Copyright (c) 2025-2026 Sounny'),
            'LICENSE must name Sounny as the copyright holder');
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.copyrightHolder, { '@type': 'Person', name: 'Sounny' },
                `${file}: JSON-LD copyrightHolder must be the Person Sounny`);
            assert.deepStrictEqual(data.copyrightHolder, data.author,
                `${file}: JSON-LD copyrightHolder must match the author`);
        }
    });

    it('every page JSON-LD declares creator Sounny', function() {
        // The structured data named the author, publisher and copyright
        // holder but never the creator, though all three are the same
        // person and the repo's LICENSE file states
        // "Copyright (c) 2025-2026 Sounny".
        const licenseText = read('LICENSE');
        assert.ok(licenseText.includes('Copyright (c) 2025-2026 Sounny'),
            'LICENSE must name Sounny as the creator');
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.creator, { '@type': 'Person', name: 'Sounny' },
                `${file}: JSON-LD creator must be the Person Sounny`);
            assert.deepStrictEqual(data.creator, data.author,
                `${file}: JSON-LD creator must match the author`);
        }
        assert.ok(!read('404.html').includes('"creator"'),
            '404.html must not declare creator (it carries no JSON-LD by design)');
    });

    it('every page JSON-LD declares keywords matching its meta keywords', function() {
        // Every page carried a meta keywords tag, but its JSON-LD
        // structured data carried no keywords at all, so search engines
        // reading only the structured data missed the per-variant terms.
        for (const file of allFiles) {
            const html = read(file);
            const meta = html.match(/<meta name="keywords" content="([^"]+)">/);
            assert.ok(meta, `${file}: meta keywords required`);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.keywords, meta[1],
                `${file}: JSON-LD keywords must match its meta keywords`);
        }
        assert.ok(!read('404.html').includes('application/ld+json'),
            '404.html must carry no JSON-LD by design');
    });

    it('every page JSON-LD declares copyrightYear 2025', function() {
        // The structured data named the copyright holder but never the
        // year copyright was first asserted, though the repo's LICENSE
        // file states "Copyright (c) 2025-2026 Sounny" — 2025 is the
        // first year of that range.
        const licenseText = read('LICENSE');
        assert.ok(licenseText.includes('Copyright (c) 2025-2026 Sounny'),
            'LICENSE must carry the 2025-2026 copyright range');
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.copyrightYear, 2025,
                `${file}: JSON-LD copyrightYear must be 2025, the first year in the LICENSE copyright range`);
        }
    });

    it('every game JSON-LD declares a PlayAction targeting its own URL', function() {
        // The structured data described each game but never said how to
        // play it, though every game is played at its own canonical URL.
        // The index CollectionPage is a catalog, not a game, so it
        // carries no PlayAction.
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.potentialAction, { '@type': 'PlayAction', target: data.url },
                `${file}: JSON-LD potentialAction must be a PlayAction targeting the game's own URL`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.notStrictEqual(indexData.potentialAction && indexData.potentialAction['@type'], 'PlayAction',
            'index.html: the CollectionPage JSON-LD must not declare a PlayAction');
    });

    it('index JSON-LD declares a SearchAction matching the catalog ?q= search', function() {
        // The catalog search really is addressable: index.html reads the
        // q parameter on load (restoreFromUrl) and writes it back as the
        // user types (syncUrl), so ?q=<term> opens the catalog already
        // filtered. The CollectionPage structured data never said so.
        assert.ok(indexHtml.includes("params.get('q')"),
            'index.html: the catalog must read the q URL parameter for the SearchAction to be true');
        assert.ok(indexHtml.includes("params.set('q', query)"),
            'index.html: the catalog must write the q URL parameter for the SearchAction to be true');
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.deepStrictEqual(indexData.potentialAction, {
            '@type': 'SearchAction',
            target: {
                '@type': 'EntryPoint',
                urlTemplate: 'https://sounny.github.io/tictacpro/?q={search_term_string}'
            },
            'query-input': 'required name=search_term_string'
        }, 'index.html: JSON-LD potentialAction must be the SearchAction for the ?q= catalog search');
        // No game page is a catalog: none may declare a SearchAction.
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.notStrictEqual(data.potentialAction && data.potentialAction['@type'], 'SearchAction',
                `${file}: a game page must not declare a SearchAction`);
        }
    });

    it('every page JSON-LD declares mainEntityOfPage as a WebPage at its own canonical URL', function() {
        // The structured data gave each page a url (its canonical) but
        // never named the page itself as the main entity's page, though
        // schema.org mainEntityOfPage is exactly that link: a WebPage
        // whose @id is the page's own canonical URL. It applies to the
        // index CollectionPage as well as every VideoGame page.
        // 404.html carries no JSON-LD by design.
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.mainEntityOfPage, { '@type': 'WebPage', '@id': data.url },
                `${file}: JSON-LD mainEntityOfPage must be a WebPage at its own url`);
            assert.strictEqual(data.mainEntityOfPage['@id'], canonicalOf(html),
                `${file}: JSON-LD mainEntityOfPage @id must equal its canonical`);
        }
        assert.ok(!read('404.html').includes('"mainEntityOfPage"'),
            '404.html must not declare mainEntityOfPage (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD declares browserRequirements Requires JavaScript', function() {
        // The structured data described each game's platform as a web
        // browser but never said JavaScript is required, though every
        // game page's own <noscript> notice says the game needs
        // JavaScript enabled to play. The index CollectionPage is a
        // catalog, not a game, so it carries no browserRequirements.
        for (const file of gameFiles) {
            const html = read(file);
            assert.ok(html.includes('needs JavaScript enabled to play'),
                `${file}: noscript notice must state JavaScript is needed`);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.browserRequirements, 'Requires JavaScript',
                `${file}: JSON-LD browserRequirements must be "Requires JavaScript"`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.browserRequirements, undefined,
            'index.html: the CollectionPage JSON-LD must not declare browserRequirements');
    });

    it('every game JSON-LD declares operatingSystem Any', function() {
        // The structured data described each game's platform as a web
        // browser but never said which operating systems it runs on,
        // though a browser game runs on any OS with a modern browser.
        // The index CollectionPage is a catalog, not a game, so it
        // carries no operatingSystem.
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.operatingSystem, 'Any',
                `${file}: JSON-LD operatingSystem must be "Any"`);
            assert.strictEqual(data.gamePlatform, 'Web browser',
                `${file}: JSON-LD gamePlatform must be "Web browser"`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.operatingSystem, undefined,
            'index.html: the CollectionPage JSON-LD must not declare operatingSystem');
    });

    it('every game JSON-LD declares numberOfPlayers matching its modes', function() {
        // The structured data said SinglePlayer/MultiPlayer in playMode
        // but never how many players each game takes. Most games offer
        // vs Computer (1 human) and 2 Players, so 1-2. Trio adds a
        // three-player mode (the computer fills the third seat in
        // vs Computer), so 1-3. Eclipse, Trivia and 3D Pro have no
        // mode selection at all and are two-player hotseat only, so 2-2.
        const hotseatOnly = ['tic-tac-eclipse.html', 'tic-tac-trivia.html', 'tic-tac-3d-pro.html'];
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            const nop = data.numberOfPlayers;
            assert.ok(nop && nop['@type'] === 'QuantitativeValue',
                `${file}: JSON-LD numberOfPlayers must be a QuantitativeValue`);
            if (hotseatOnly.includes(file)) {
                assert.deepStrictEqual([nop.minValue, nop.maxValue], [2, 2],
                    `${file}: hotseat-only game must declare 2-2 players`);
            } else if (file === 'tic-tac-trio.html') {
                assert.deepStrictEqual([nop.minValue, nop.maxValue], [1, 3],
                    'tic-tac-trio.html: three-player game must declare 1-3 players');
            } else {
                assert.deepStrictEqual([nop.minValue, nop.maxValue], [1, 2],
                    `${file}: JSON-LD numberOfPlayers must declare 1-2 players`);
            }
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.numberOfPlayers, undefined,
            'index.html: the CollectionPage JSON-LD must not declare numberOfPlayers');
    });

    it('every game JSON-LD declares isFamilyFriendly true', function() {
        // The structured data never said the games are family friendly,
        // though every variant is an all-ages tic tac toe game:
        // opensearch.xml declares AdultContent false and the manifest
        // categories are games/entertainment. The index CollectionPage
        // is a catalog, not a game, so it carries no isFamilyFriendly.
        const opensearch = read('opensearch.xml');
        assert.ok(opensearch.includes('<AdultContent>false</AdultContent>'),
            'opensearch.xml: AdultContent false must back isFamilyFriendly');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.isFamilyFriendly, true,
                `${file}: JSON-LD isFamilyFriendly must be true`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.isFamilyFriendly, undefined,
            'index.html: the CollectionPage JSON-LD must not declare isFamilyFriendly');
    });

    it('every game JSON-LD declares contentRating Everyone', function() {
        // The structured data carried no content rating, though every
        // variant is an all-ages tic tac toe game: isFamilyFriendly is
        // true, opensearch.xml declares AdultContent false, and every
        // page carries <meta name="rating" content="general">. The
        // index CollectionPage is a catalog, not a game, so it carries
        // no contentRating.
        const opensearch = read('opensearch.xml');
        assert.ok(opensearch.includes('<AdultContent>false</AdultContent>'),
            'opensearch.xml: AdultContent false must back contentRating');
        for (const file of gameFiles) {
            const html = read(file);
            assert.ok(html.includes('<meta name="rating" content="general">'),
                `${file}: rating meta general must back contentRating`);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.contentRating, 'Everyone',
                `${file}: JSON-LD contentRating must be Everyone`);
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData.contentRating, undefined,
            'index.html: the CollectionPage JSON-LD must not declare contentRating');
    });

    it('every page JSON-LD declares image matching its og:image', function() {
        // The structured data named no image, though every page already
        // carries the shared 1200x630 og-image.png as its og:image and
        // twitter:image, and that file exists at the site root.
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            const ogImage = html.match(/<meta property="og:image" content="([^"]+)">/);
            assert.ok(ogImage, `${file}: og:image meta required`);
            assert.strictEqual(data.image, ogImage[1],
                `${file}: JSON-LD image must equal its og:image`);
            assert.strictEqual(data.image, 'https://sounny.github.io/tictacpro/og-image.png',
                `${file}: JSON-LD image must be the shared og-image.png`);
        }
        assert.ok(fs.existsSync(path.join(root, 'og-image.png')), 'og-image.png must exist');
    });

    it('every page JSON-LD declares thumbnailUrl matching its og:image', function() {
        // The structured data named an image but no thumbnail, though
        // every page already carries the shared 1200x630 og-image.png
        // as its og:image, twitter:image and JSON-LD image, and that
        // file exists at the site root. 404.html is not part of
        // allFiles and carries no JSON-LD by design.
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            const ogImage = html.match(/<meta property="og:image" content="([^"]+)">/);
            assert.ok(ogImage, `${file}: og:image meta required`);
            assert.strictEqual(data.thumbnailUrl, ogImage[1],
                `${file}: JSON-LD thumbnailUrl must equal its og:image`);
            assert.strictEqual(data.thumbnailUrl, data.image,
                `${file}: JSON-LD thumbnailUrl must equal its JSON-LD image`);
            assert.strictEqual(data.thumbnailUrl, 'https://sounny.github.io/tictacpro/og-image.png',
                `${file}: JSON-LD thumbnailUrl must be the shared og-image.png`);
        }
        assert.ok(fs.existsSync(path.join(root, 'og-image.png')), 'og-image.png must exist');
    });

    it('every page JSON-LD dateModified matches its sitemap lastmod and every game isPartOf the collection', function() {
        // Structured data carried no modification date and no link back
        // to the collection it belongs to, though sitemap.xml already
        // records a lastmod per page and index.html is that collection.
        const sitemap = read('sitemap.xml');
        const lastmodOf = {};
        for (const [, loc, lastmod] of sitemap.matchAll(/<url><loc>([^<]+)<\/loc><lastmod>([^<]+)<\/lastmod>/g)) {
            lastmodOf[loc] = lastmod;
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.dateModified, lastmodOf[data.url],
                `${file}: JSON-LD dateModified must equal its sitemap lastmod`);
        }
        assert.ok(!('isPartOf' in indexData), 'index: the collection itself must not declare isPartOf');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.isPartOf,
                { '@type': 'CollectionPage', name: indexData.name, url: SITE },
                `${file}: JSON-LD isPartOf must be the index CollectionPage`);
        }
    });

    it('every page JSON-LD declares datePublished matching its first git commit date', function() {
        this.timeout(15000);
        // The structured data carried a dateModified but no
        // datePublished, though git history records when each page
        // first appeared. datePublished is that first-commit date,
        // so it can never be later than dateModified. 404.html
        // carries no JSON-LD by design.
        const { execFileSync } = require('child_process');
        const publishedOf = {};
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(data.datePublished),
                `${file}: JSON-LD datePublished must be YYYY-MM-DD, got ${data.datePublished}`);
            assert.ok(!Number.isNaN(Date.parse(data.datePublished)),
                `${file}: JSON-LD datePublished must be a real date`);
            assert.ok(data.datePublished <= data.dateModified,
                `${file}: JSON-LD datePublished ${data.datePublished} must not be after dateModified ${data.dateModified}`);
            publishedOf[file] = data.datePublished;
        }
        assert.ok(!read('404.html').includes('"datePublished"'),
            '404.html must not declare datePublished (it carries no JSON-LD by design)');
        // One git log pass over all history: the last date a file
        // appears under (iterating newest first) is its first commit date.
        let log;
        try {
            log = execFileSync('git', ['log', '--format=%cs', '--name-only', '--', 'index.html', ...gameFiles], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
        } catch (err) {
            return; // No git history available (e.g. a source tarball): the format/order checks above still apply.
        }
        const firstCommit = {};
        let currentDate = null;
        for (const line of log.split('\n')) {
            if (/^\d{4}-\d{2}-\d{2}$/.test(line)) { currentDate = line; continue; }
            if (line && currentDate) firstCommit[line] = currentDate;
        }
        for (const file of allFiles) {
            const committed = firstCommit[file];
            if (!committed) continue; // File not tracked by git: nothing to compare against.
            assert.strictEqual(publishedOf[file], committed,
                `${file}: JSON-LD datePublished ${publishedOf[file]} must equal its first git commit date ${committed}`);
        }
    });

    it('every page JSON-LD declares isAccessibleForFree true', function() {
        // The structured data never said the games are free, though
        // every game page's own description ends "Play free in Tic Tac
        // Pro." and the index description says "free in your browser" —
        // there is no paywall, account or purchase anywhere in the repo.
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.isAccessibleForFree, true,
                `${file}: JSON-LD isAccessibleForFree must be true`);
            const desc = html.match(/<meta name="description" content="([^"]*)">/);
            assert.ok(desc && /free/i.test(desc[1]),
                `${file}: meta description must back the free claim`);
        }
    });

    it('every page JSON-LD declares the ISC license URL', function() {
        // The structured data never named a license, though every page
        // links rel="license" to the repo's LICENSE file (ISC License,
        // Copyright (c) 2025-2026 Sounny) and package.json declares ISC.
        const licenseText = read('LICENSE');
        assert.ok(licenseText.startsWith('ISC License'),
            'LICENSE must be the ISC License');
        for (const file of allFiles) {
            const html = read(file);
            assert.ok(html.includes('<link rel="license" href="LICENSE">'),
                `${file}: license link to LICENSE required`);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.license, SITE + 'LICENSE',
                `${file}: JSON-LD license must be the canonical LICENSE URL`);
        }
    });

    it('every game JSON-LD declares a free (price 0) Offer and the index declares none', function() {
        // The structured data said the games are free (isAccessibleForFree)
        // but carried no Offer, though every game page's own description
        // ends "Play free in Tic Tac Pro." and there is no paywall,
        // account or purchase anywhere in the repo. The Offer belongs on
        // the VideoGame pages only — the index is a CollectionPage, not
        // a product being offered.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.offers,
                { '@type': 'Offer', price: '0', priceCurrency: 'USD', availability: 'https://schema.org/InStock', url: data.url, seller: { '@type': 'Person', name: 'Sounny' }, category: 'Game', itemOffered: { '@type': 'VideoGame', name: data.name, url: data.url }, businessFunction: 'https://purl.org/goodrelations/v1#Sell' },
                `${file}: JSON-LD offers must be the free Offer`);
            const desc = html.match(/<meta name="description" content="([^"]*)">/);
            assert.ok(desc && /free/i.test(desc[1]),
                `${file}: meta description must back the free Offer`);
        }
    });

    it('every game JSON-LD Offer declares availability InStock and the index declares none', function() {
        // The free Offer said nothing about availability, though every
        // game is live and playable at its own canonical URL — there is
        // no waitlist, preorder or stock limit anywhere in the repo.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.offers.availability, 'https://schema.org/InStock',
                `${file}: JSON-LD Offer availability must be InStock`);
            assert.strictEqual(data.offers.price, '0',
                `${file}: an InStock Offer for a live game must stay free`);
        }
    });

    it('every game JSON-LD Offer declares its url as the game canonical and the index declares none', function() {
        // The free Offer named no location, though schema.org Offer.url
        // is where the offer is available — here, the game's own page,
        // which is also its JSON-LD url and its <link rel="canonical">.
        // The index CollectionPage is not an offer, so it carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.offers.url, data.url,
                `${file}: JSON-LD Offer url must equal the game url`);
            assert.strictEqual(data.offers.url, canonicalOf(html),
                `${file}: JSON-LD Offer url must equal its canonical`);
        }
        assert.ok(!read('404.html').includes('"offers"'),
            '404.html must not declare offers (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD Offer declares its seller as the publisher Sounny and the index declares none', function() {
        // The free Offer named no seller, though the site is published
        // by the same person every JSON-LD block already names as its
        // publisher, author and creator — Sounny (LICENSE: Copyright
        // (c) 2025-2026 Sounny). The index CollectionPage is not an
        // offer, so it carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.offers.seller, { '@type': 'Person', name: 'Sounny' },
                `${file}: JSON-LD Offer seller must be the Person Sounny`);
            assert.deepStrictEqual(data.offers.seller, data.publisher,
                `${file}: JSON-LD Offer seller must equal the publisher`);
        }
        assert.ok(!read('404.html').includes('"seller"'),
            '404.html must not declare a seller (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD Offer declares its category as Game and the index declares none', function() {
        // The free Offer named no category, though every game page's
        // own JSON-LD already classifies the game itself with
        // applicationCategory "Game" — the Offer is for that game, so
        // its category is the same. The index CollectionPage is not
        // an offer, so it carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.offers.category, 'Game',
                `${file}: JSON-LD Offer category must be Game`);
            assert.strictEqual(data.offers.category, data.applicationCategory,
                `${file}: JSON-LD Offer category must equal the game applicationCategory`);
        }
        assert.ok(!read('404.html').includes('"category"'),
            '404.html must not declare a category (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD Offer declares its itemOffered as the game itself and the index declares none', function() {
        // The free Offer named no item offered, though schema.org
        // Offer.itemOffered is the item the offer is for — here the
        // game on that very page, identified by its own JSON-LD name
        // and url. The index CollectionPage is not an offer, so it
        // carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.offers.itemOffered, { '@type': 'VideoGame', name: data.name, url: data.url },
                `${file}: JSON-LD Offer itemOffered must be the game itself`);
            assert.strictEqual(data.offers.itemOffered.url, canonicalOf(html),
                `${file}: JSON-LD Offer itemOffered url must equal its canonical`);
        }
        assert.ok(!read('404.html').includes('"itemOffered"'),
            '404.html must not declare itemOffered (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD Offer declares its businessFunction as Sell and the index declares none', function() {
        // The free Offer named no business function, though schema.org
        // Offer.businessFunction states what the offer does — here Sell
        // (the GoodRelations term for offering the item, at price 0),
        // matching the free price already declared. The index
        // CollectionPage is not an offer, so it carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('offers' in indexData), 'index: the collection itself must not declare offers');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.strictEqual(data.offers.businessFunction, 'https://purl.org/goodrelations/v1#Sell',
                `${file}: JSON-LD Offer businessFunction must be Sell`);
            assert.strictEqual(data.offers.price, '0',
                `${file}: a Sell Offer for a live game must stay free`);
        }
        assert.ok(!read('404.html').includes('"businessFunction"'),
            '404.html must not declare businessFunction (it carries no JSON-LD by design)');
    });

    it('every game JSON-LD declares a breadcrumb from the collection root to itself and the index declares none', function() {
        // Each game is reached from the catalog, and its head already
        // declares rel="up"/rel="contents" to the collection root, but
        // its JSON-LD named no breadcrumb trail. The trail is the
        // collection root (named as the index JSON-LD names it) then
        // the game itself, by its own name and canonical URL. The
        // index is the root of the trail, so it carries none.
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.ok(!('breadcrumb' in indexData), 'index: the collection root must not declare a breadcrumb');
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.deepStrictEqual(data.breadcrumb, {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    { '@type': 'ListItem', position: 1, name: 'Tic Tac Pro', item: 'https://sounny.github.io/tictacpro/' },
                    { '@type': 'ListItem', position: 2, name: data.name, item: data.url }
                ]
            }, `${file}: JSON-LD breadcrumb must run from the collection root to the game itself`);
            assert.strictEqual(data.breadcrumb.itemListElement[1].item, canonicalOf(html),
                `${file}: JSON-LD breadcrumb final item must equal its canonical`);
        }
        assert.ok(!read('404.html').includes('"breadcrumb"'),
            '404.html must not declare breadcrumb (it carries no JSON-LD by design)');
    });

    it('every page carries the shared identity, indexing and social metas', function() {
        const shared = [
            '<meta name="referrer" content="strict-origin-when-cross-origin">',
            '<meta name="author" content="Sounny">',
            '<meta name="color-scheme" content="dark">',
            '<meta name="robots" content="index, follow">',
            '<meta name="rating" content="general">',
            '<meta name="format-detection" content="telephone=no">',
            '<meta name="msapplication-TileColor" content="#0f172a">',
            '<meta name="msapplication-config" content="browserconfig.xml">',
            '<meta name="msapplication-TileImage" content="mstile-150x150.png">',
            '<meta name="application-name" content="Tic Tac Pro">',
            '<meta name="apple-mobile-web-app-title" content="Tic Tac Pro">',
            '<meta name="mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-capable" content="yes">',
            '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
            '<meta property="og:site_name" content="Tic Tac Pro">',
            '<meta property="og:locale" content="en_US">',
            '<meta property="og:type" content="website">',
            '<meta name="twitter:card" content="summary_large_image">',
            '<meta name="twitter:domain" content="sounny.github.io">',
            '<meta name="twitter:site" content="@sounny">',
            '<meta name="twitter:creator" content="@sounny">',
        ];
        for (const file of allFiles) {
            const html = read(file);
            for (const needle of shared) {
                assert.ok(html.includes(needle), `${file}: missing ${needle}`);
            }
            const canonical = canonicalOf(html);
            assert.ok(
                html.includes(`<meta name="twitter:url" content="${canonical}">`),
                `${file}: twitter:url must equal canonical`
            );
            assert.ok(
                html.includes(`<meta name="msapplication-starturl" content="${canonical}">`),
                `${file}: msapplication-starturl must equal canonical`
            );
        }
    });

    it('every page social card is complete and matches its title, description and image', function() {
        const imageUrl = SITE + 'og-image.png';
        const imageAlt = 'Tic Tac Pro — 62 tic tac toe variants in your browser';
        for (const file of allFiles) {
            const html = read(file);
            const title = stripTags(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
            const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
            for (const needle of [
                `<meta property="og:title" content="${title}">`,
                `<meta name="twitter:title" content="${title}">`,
                `<meta property="og:description" content="${description}">`,
                `<meta name="twitter:description" content="${description}">`,
                `<meta property="og:image" content="${imageUrl}">`,
                `<meta property="og:image:secure_url" content="${imageUrl}">`,
                '<meta property="og:image:type" content="image/png">',
                '<meta property="og:image:width" content="1200">',
                '<meta property="og:image:height" content="630">',
                `<meta property="og:image:alt" content="${imageAlt}">`,
                `<meta name="twitter:image" content="${imageUrl}">`,
                `<meta name="twitter:image:alt" content="${imageAlt}">`,
            ]) {
                assert.ok(html.includes(needle), `${file}: missing ${needle}`);
            }
        }
        const pngPath = path.join(root, 'og-image.png');
        assert.ok(fs.existsSync(pngPath), 'og-image.png must exist');
        const png = fs.readFileSync(pngPath);
        assert.strictEqual(png.readUInt32BE(16), 1200, 'og-image.png must be 1200px wide');
        assert.strictEqual(png.readUInt32BE(20), 630, 'og-image.png must be 630px high');
        assert.ok(read('og-image.svg').includes(`${gameFiles.length} tic tac toe variants in your browser`), 'og-image.svg tagline count must match the live variant count (the PNG is rendered from it and the og:image:alt text copies it)');
    });

    it('every page declares og:updated_time matching its JSON-LD dateModified', function() {
        for (const file of allFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            assert.ok(data.dateModified, `${file}: JSON-LD dateModified required`);
            const needle = `<meta property="og:updated_time" content="${data.dateModified}">`;
            assert.strictEqual(html.split(needle).length - 1, 1, `${file}: exactly one og:updated_time matching its JSON-LD dateModified required`);
        }
        assert.ok(!read('404.html').includes('og:updated_time'), '404.html carries no JSON-LD dateModified, so it must not declare og:updated_time');
    });

    it('mask-icon.svg exists, is a single-colour silhouette and has no background', function() {
        const svgPath = path.join(root, 'mask-icon.svg');
        assert.ok(fs.existsSync(svgPath), 'mask-icon.svg must exist');
        const svg = read('mask-icon.svg');
        assert.ok(svg.includes('viewBox="0 0 64 64"'), 'mask-icon.svg must use the 64x64 viewBox');
        assert.ok(!/<rect/.test(svg), 'mask-icon.svg must have no background rect (Safari applies the colour)');
        const colours = [...svg.matchAll(/(?:stroke|fill)="(?!none)([^"]+)"/g)].map(m => m[1]);
        assert.ok(colours.length > 0, 'mask-icon.svg must draw the X and O marks');
        assert.deepStrictEqual([...new Set(colours)], ['#000'], 'mask-icon.svg must be a single colour (#000)');
    });

    it('small PNG favicons exist at exactly 16x16 and 32x32', function() {
        for (const size of [16, 32]) {
            const iconPath = path.join(root, `icon-${size}.png`);
            assert.ok(fs.existsSync(iconPath), `icon-${size}.png must exist`);
            const png = fs.readFileSync(iconPath);
            assert.strictEqual(png.readUInt32BE(16), size, `icon-${size}.png must be ${size}px wide`);
            assert.strictEqual(png.readUInt32BE(20), size, `icon-${size}.png must be ${size}px high`);
        }
    });

    it('favicon.ico is a valid multi-size ICO built from the 16 and 32 PNG favicons', function() {
        const icoPath = path.join(root, 'favicon.ico');
        assert.ok(fs.existsSync(icoPath), 'favicon.ico must exist at the site root (browsers request it by default)');
        const ico = fs.readFileSync(icoPath);
        assert.strictEqual(ico.readUInt16LE(0), 0, 'favicon.ico reserved field must be 0');
        assert.strictEqual(ico.readUInt16LE(2), 1, 'favicon.ico type must be 1 (icon)');
        assert.strictEqual(ico.readUInt16LE(4), 2, 'favicon.ico must contain exactly 2 images');
        const sizes = [];
        for (let i = 0; i < 2; i++) {
            const entry = 6 + i * 16;
            const size = ico[entry] || 256;
            sizes.push(size);
            const bytes = ico.readUInt32LE(entry + 8);
            const offset = ico.readUInt32LE(entry + 12);
            const png = ico.subarray(offset, offset + bytes);
            assert.strictEqual(png.toString('latin1', 1, 4), 'PNG', `favicon.ico ${size}px entry must embed a PNG`);
            assert.strictEqual(png.readUInt32BE(16), size, `favicon.ico ${size}px entry PNG must be ${size}px wide`);
            assert.strictEqual(png.readUInt32BE(20), size, `favicon.ico ${size}px entry PNG must be ${size}px high`);
            assert.ok(png.equals(fs.readFileSync(path.join(root, `icon-${size}.png`))), `favicon.ico ${size}px entry must match icon-${size}.png`);
        }
        assert.deepStrictEqual(sizes, [16, 32], 'favicon.ico must carry the 16px and 32px sizes');
        assert.ok(read('404.html').includes('<link rel="shortcut icon" href="favicon.ico">'), '404.html: shortcut icon link to favicon.ico required');
    });

    it('every result modal is a labelled dialog that starts hidden', function() {
        let modalPages = 0;
        for (const file of gameFiles) {
            const html = read(file);
            const modal = html.match(/<[a-z]+[^>]*role="dialog"[^>]*>/);
            if (!modal) continue;
            modalPages += 1;
            const tag = modal[0];
            assert.ok(tag.includes('aria-modal="true"'), `${file}: dialog must be aria-modal`);
            assert.ok(tag.includes('aria-hidden="true"'), `${file}: dialog must start aria-hidden`);
            const labelledby = tag.match(/aria-labelledby="([^"]+)"/);
            assert.ok(labelledby, `${file}: dialog must be aria-labelledby`);
            assert.ok(html.includes(`id="${labelledby[1]}"`), `${file}: dialog label target #${labelledby[1]} must exist`);
        }
        assert.strictEqual(modalPages, 62, 'exactly 62 game pages have a result modal');
    });

    it('every game-area, mode and extra selection region is a labelled group', function() {
        let gameAreas = 0;
        let modeSelections = 0;
        for (const file of gameFiles) {
            const html = read(file);
            if (html.includes('id="gameArea"')) {
                gameAreas += 1;
                assert.ok(/id="gameArea"[^>]*role="group" aria-label="Game area"/.test(html), `${file}: #gameArea must be a labelled group`);
            }
            if (html.includes('id="modeSelection"')) {
                modeSelections += 1;
                assert.ok(/id="modeSelection"[^>]*role="group" aria-label="Game mode selection"/.test(html), `${file}: #modeSelection must be a labelled group`);
            }
            for (const region of html.match(/<[a-z]+[^>]*id="[a-zA-Z]*Selection"[^>]*>/g) || []) {
                assert.ok(region.includes('role="group"') && region.includes('aria-label="'), `${file}: selection region must be a labelled group: ${region}`);
            }
        }
        assert.strictEqual(gameAreas, 59, 'exactly 59 game pages have a #gameArea');
        assert.strictEqual(modeSelections, 59, 'exactly 59 game pages have a #modeSelection');
        assert.ok(/id="difficultySelection"[^>]*aria-label="Difficulty selection"/.test(read('tic-tac-classic.html')), 'Classic #difficultySelection label required');
        assert.ok(/id="symbolSelection"[^>]*aria-label="Symbol selection"/.test(read('tic-tac-wild.html')), 'Wild #symbolSelection label required');
    });

    it('every auxiliary dynamic indicator carries a polite live region', function() {
        const aux = [
            ['tic-tac-wind.html', 'windInfo'],
            ['tic-tac-chaos.html', 'boardSizeIndicator'],
            ['tic-tac-eclipse.html', 'eclipseBadge'],
        ];
        for (const [file, id] of aux) {
            const tag = read(file).match(new RegExp(`<[a-z]+[^>]*id="${id}"[^>]*>`));
            assert.ok(tag, `${file}: #${id} must exist`);
            assert.ok(tag[0].includes('aria-live="polite"'), `${file}: #${id} must be aria-live="polite"`);
        }
    });

    it('manifest declares display fallback, orientation, no related apps and screenshots that exist', function() {
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.deepStrictEqual(manifest.display_override, ['window-controls-overlay', 'standalone', 'minimal-ui'], 'manifest display_override must try window-controls-overlay first (installed app title bar overlays the page header area on supporting desktops), then fall back to standalone and minimal-ui');
        assert.strictEqual(manifest.display, 'standalone');
        assert.deepStrictEqual(manifest.launch_handler, { client_mode: 'navigate-existing' }, 'manifest must declare launch_handler client_mode navigate-existing so launching the installed app reuses its existing window instead of opening a duplicate');
        assert.strictEqual(manifest.handle_links, 'preferred', 'manifest must declare handle_links preferred so links into the app scope open in the installed app instead of a browser tab');
        assert.deepStrictEqual(manifest.edge_side_panel, { preferred_width: 400 }, 'manifest must declare edge_side_panel preferred_width 400 so the installed app opens at a usable width in the Microsoft Edge sidebar');
        assert.deepStrictEqual(manifest.protocol_handlers, [{ protocol: 'web+ttt', url: 'https://sounny.github.io/tictacpro/?q=%s' }], 'manifest must declare a web+ttt protocol handler on the catalog root feeding the term into the ?q= search the catalog already reads, so a web+ttt:classic link opens the installed app filtered to that game');
        assert.deepStrictEqual(manifest.share_target, { action: 'https://sounny.github.io/tictacpro/', method: 'GET', enctype: 'application/x-www-form-urlencoded', params: { title: 'shared_title', text: 'q', url: 'shared_url' } }, 'manifest must declare a GET share_target on the catalog root mapping shared text to the ?q= search the catalog already reads, so sharing a game name to the installed app searches the catalog for it');
        assert.strictEqual(manifest.orientation, 'any');
        assert.strictEqual(manifest.prefer_related_applications, false);
        assert.deepStrictEqual(manifest.related_applications, [], 'manifest must declare an empty related_applications list (no native app exists; prefer_related_applications is false)');
        assert.ok(Array.isArray(manifest.screenshots) && manifest.screenshots.length >= 2, 'manifest must declare screenshots');
        const factors = manifest.screenshots.map(s => s.form_factor).sort();
        assert.deepStrictEqual(factors, ['narrow', 'wide']);
        for (const shot of manifest.screenshots) {
            assert.ok(fs.existsSync(path.join(root, shot.src)), `screenshot ${shot.src} must exist`);
            assert.ok(/^\d+x\d+$/.test(shot.sizes), `screenshot ${shot.src} must declare sizes`);
            assert.ok(shot.label, `screenshot ${shot.src} must carry a label`);
        }
        const wide = manifest.screenshots.find(s => s.form_factor === 'wide');
        assert.strictEqual(wide.src, 'og-image.png', 'wide screenshot must be the raster og-image.png (installers do not render SVG screenshots)');
        assert.strictEqual(wide.type, 'image/png', 'wide screenshot type must be image/png');
        for (const shot of manifest.screenshots) {
            assert.strictEqual(shot.type, 'image/png', `screenshot ${shot.src} type must be image/png`);
            const png = fs.readFileSync(path.join(root, shot.src));
            assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, shot.sizes, `screenshot ${shot.src} declared sizes must match the PNG dimensions`);
        }
    });

    it('browserconfig.xml names a 150x150 tile logo that exists and the slate tile colour', function() {
        const xml = read('browserconfig.xml');
        assert.ok(xml.includes('<TileColor>#0f172a</TileColor>'), 'browserconfig TileColor must match theme-color');
        const logo = xml.match(/<square150x150logo src="([^"]+)"\/>/);
        assert.ok(logo, 'browserconfig must declare a square150x150logo');
        const logoPath = path.join(root, logo[1]);
        assert.ok(fs.existsSync(logoPath), `tile logo ${logo[1]} must exist`);
        const png = fs.readFileSync(logoPath);
        assert.strictEqual(png.readUInt32BE(16), 150, 'tile logo width must be 150');
        assert.strictEqual(png.readUInt32BE(20), 150, 'tile logo height must be 150');
    });

    it('browserconfig.xml names 70x70, 310x310 and wide 310x150 tile logos that exist at their declared sizes', function() {
        const xml = read('browserconfig.xml');
        const expected = [
            ['square70x70logo', 70, 70],
            ['square310x310logo', 310, 310],
            ['wide310x150logo', 310, 150],
        ];
        for (const [tag, width, height] of expected) {
            const logo = xml.match(new RegExp(`<${tag} src="([^"]+)"/>`));
            assert.ok(logo, `browserconfig must declare a ${tag}`);
            const logoPath = path.join(root, logo[1]);
            assert.ok(fs.existsSync(logoPath), `tile logo ${logo[1]} must exist`);
            const png = fs.readFileSync(logoPath);
            assert.strictEqual(png.readUInt32BE(16), width, `${tag} width must be ${width}`);
            assert.strictEqual(png.readUInt32BE(20), height, `${tag} height must be ${height}`);
        }
    });

    it('security.txt is a valid RFC 9116 file with a future Expires and the repo contact', function() {
        const text = read('security.txt');
        const field = name => {
            const m = text.match(new RegExp(`^${name}: (.+)$`, 'm'));
            assert.ok(m, `security.txt must carry a ${name} field`);
            return m[1].trim();
        };
        assert.strictEqual(field('Contact'), 'https://github.com/sounny/tictacpro/issues');
        assert.strictEqual(field('Canonical'), SITE + 'security.txt');
        const expires = Date.parse(field('Expires'));
        assert.ok(!Number.isNaN(expires), 'security.txt Expires must be a real date');
        assert.ok(expires > Date.now(), 'security.txt Expires must be in the future');
    });

    it('.well-known/security.txt exists and is identical to the root security.txt', function() {
        const wellKnownPath = path.join(root, '.well-known', 'security.txt');
        assert.ok(fs.existsSync(wellKnownPath), '.well-known/security.txt must exist at the standard RFC 9116 location (servable now that .nojekyll disables Jekyll)');
        assert.strictEqual(fs.readFileSync(wellKnownPath, 'utf8'), read('security.txt'), '.well-known/security.txt must be identical to the root security.txt (its Canonical field points at the root copy)');
    });

    it('.nojekyll exists so GitHub Pages serves the static site without Jekyll processing', function() {
        assert.ok(fs.existsSync(path.join(root, '.nojekyll')), '.nojekyll must exist at the site root (Jekyll would drop dotfolders such as .well-known and process static files)');
    });

    it('humans.txt credits the creator and every page links it as the author file', function() {
        assert.ok(fs.existsSync(path.join(root, 'humans.txt')), 'humans.txt must exist');
        const text = read('humans.txt');
        assert.ok(text.includes('Creator: Sounny'), 'humans.txt must credit Sounny');
        assert.ok(text.includes(`Site: ${SITE}`), 'humans.txt Site must be the canonical site root');
        assert.ok(text.includes('Contact: https://github.com/sounny/tictacpro/issues'), 'humans.txt Contact must be the repo issues URL');
        assert.ok(text.includes('Language: English'), 'humans.txt must declare the site language');
        assert.ok(text.includes(`Components: ${gameFiles.length} tic tac toe variants`), 'humans.txt Components count must match the live variant count');
        for (const file of allFiles) {
            assert.ok(
                read(file).includes('<link rel="author" type="text/plain" href="humans.txt">'),
                `${file}: author link to humans.txt required`
            );
        }
    });

    it('LICENSE matches the package.json license and the README names it', function() {
        const pkg = JSON.parse(read('package.json'));
        assert.strictEqual(pkg.license, 'ISC', 'package.json must declare the ISC license');
        assert.ok(fs.existsSync(path.join(root, 'LICENSE')), 'LICENSE file must exist');
        const text = read('LICENSE');
        assert.ok(text.startsWith('ISC License'), 'LICENSE must be the ISC License text');
        assert.ok(text.includes('Copyright (c) 2025-2026 Sounny'), 'LICENSE must carry the Sounny copyright line');
        assert.ok(text.includes('Permission to use, copy, modify, and/or distribute this software'), 'LICENSE must carry the ISC permission grant');
        assert.ok(text.includes('THE SOFTWARE IS PROVIDED "AS IS"'), 'LICENSE must carry the ISC warranty disclaimer');
        assert.ok(read('README.md').includes('[LICENSE](LICENSE)'), 'README must link to the LICENSE file');
        for (const file of [...allFiles, '404.html']) {
            assert.ok(
                read(file).includes('<link rel="license" href="LICENSE">'),
                `${file}: license link to LICENSE required`
            );
        }
    });

    it('package.json metadata matches the repo, the live site and the byline', function() {
        const pkg = JSON.parse(read('package.json'));
        assert.strictEqual(pkg.name, 'tictacpro', 'package.json name must be the repo name');
        assert.strictEqual(pkg.author, 'Sounny', 'package.json author must match the LICENSE / humans.txt byline');
        assert.strictEqual(pkg.homepage, SITE, 'package.json homepage must be the live site, not the repo readme');
        assert.strictEqual(pkg.repository.url, 'git+https://github.com/sounny/tictacpro.git', 'package.json repository must be the GitHub repo');
        assert.strictEqual(pkg.bugs.url, 'https://github.com/sounny/tictacpro/issues', 'package.json bugs must be the repo issues URL');
        assert.ok(Array.isArray(pkg.keywords) && pkg.keywords.length >= 1, 'package.json keywords must not be empty');
        for (const keyword of ['tic tac toe', 'browser game', 'Tic Tac Pro']) {
            assert.ok(pkg.keywords.includes(keyword), `package.json keywords must include "${keyword}"`);
        }
        assert.ok(!('main' in pkg) || fs.existsSync(path.join(root, pkg.main)), 'package.json main, if declared, must point at a file that exists');
    });

    it('every local href/src in every HTML page resolves to a file that exists', function() {
        // Broken-link checks were previously run by hand each polish run;
        // this guard makes them permanent, covering the 404 page too (it is
        // not part of allFiles). Remote, data:, mailto: and in-page fragment
        // references are not local files and are skipped.
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
            assert.ok(refs.length > 0, `${file}: at least one href/src expected`);
            let localCount = 0;
            for (const ref of refs) {
                if (/^(?:https?:|data:|mailto:|#)/.test(ref)) continue;
                const target = ref.split('#')[0].split('?')[0];
                if (!target) continue;
                localCount += 1;
                assert.ok(
                    fs.existsSync(path.join(root, target)),
                    `${file}: local reference ${ref} must resolve to an existing file`
                );
            }
            assert.ok(localCount > 0, `${file}: at least one local href/src expected`);
        }
    });

    it('manifest identity fields match the site, the theme colour and the page language', function() {
        // The manifest's identity fields were added across several polish
        // runs but never guarded; a drift in id/start_url/scope would break
        // the installed app's launch URL, and a theme drift would split the
        // installed UI from every page's theme-color meta.
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.strictEqual(manifest.name, 'Tic Tac Pro');
        assert.strictEqual(manifest.short_name, 'Tic Tac Pro');
        assert.strictEqual(manifest.description, '62 tic tac toe variants in your browser');
        assert.strictEqual(manifest.lang, 'en');
        assert.strictEqual(manifest.dir, 'ltr');
        assert.strictEqual(manifest.id, SITE, 'manifest id must be the canonical site root');
        assert.strictEqual(manifest.start_url, SITE, 'manifest start_url must be the canonical site root');
        assert.strictEqual(manifest.scope, SITE, 'manifest scope must be the canonical site root');
        assert.strictEqual(manifest.theme_color, '#0f172a', 'manifest theme_color must match every page theme-color');
        assert.strictEqual(manifest.background_color, '#0f172a', 'manifest background_color must match the slate theme');
        assert.deepStrictEqual(manifest.categories, ['games', 'entertainment']);
    });

    it('every game page JSON-LD is a complete VideoGame and the index ItemList mirrors the catalog order', function() {
        // The earlier JSON-LD guard checked only url == canonical (and the
        // index item count); the remaining fields were built from each
        // page's title and meta description in the JSON-LD run and could
        // drift silently. Meta descriptions encode apostrophes as &#x27;,
        // so decode that entity before comparing.
        const decode = text => text.replace(/&#x27;/g, "'");
        for (const file of gameFiles) {
            const html = read(file);
            const data = JSON.parse([...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
            const title = stripTags(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
            const description = html.match(/<meta name="description" content="([^"]+)"/)[1];
            assert.strictEqual(data['@context'], 'https://schema.org', `${file}: JSON-LD @context required`);
            assert.strictEqual(data['@type'], 'VideoGame', `${file}: JSON-LD @type must be VideoGame`);
            assert.strictEqual(data.name, title, `${file}: JSON-LD name must equal the page title`);
            assert.strictEqual(data.description, decode(description), `${file}: JSON-LD description must equal the meta description`);
            assert.strictEqual(data.applicationCategory, 'Game', `${file}: JSON-LD applicationCategory must be Game`);
            assert.strictEqual(data.genre, 'Tic Tac Toe', `${file}: JSON-LD genre must be Tic Tac Toe`);
            assert.strictEqual(data.gamePlatform, 'Web browser', `${file}: JSON-LD gamePlatform must be Web browser`);
            // Eclipse, Trivia and 3D Pro have no mode selection and no
            // computer opponent (the numberOfPlayers guard above already
            // treats them as hotseat-only 2-2), so they are MultiPlayer
            // only; every other game offers vs Computer + 2 Players.
            const hotseatOnly = ['tic-tac-eclipse.html', 'tic-tac-trivia.html', 'tic-tac-3d-pro.html'];
            if (hotseatOnly.includes(file)) {
                assert.deepStrictEqual(data.playMode, ['MultiPlayer'], `${file}: hotseat-only JSON-LD playMode must list MultiPlayer only`);
                assert.ok(!html.includes('id="modeSelection"'), `${file}: hotseat-only game must have no mode selection`);
            } else {
                assert.deepStrictEqual(data.playMode, ['SinglePlayer', 'MultiPlayer'], `${file}: JSON-LD playMode must list SinglePlayer and MultiPlayer`);
            }
        }
        const indexData = JSON.parse([...indexHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)][0][1]);
        assert.strictEqual(indexData['@context'], 'https://schema.org', 'index: JSON-LD @context required');
        assert.strictEqual(indexData['@type'], 'CollectionPage', 'index: JSON-LD @type must be CollectionPage');
        assert.strictEqual(indexData.mainEntity['@type'], 'ItemList', 'index: mainEntity must be an ItemList');
        assert.strictEqual(indexData.mainEntity.numberOfItems, 62, 'index: ItemList numberOfItems must be 62');
        const items = indexData.mainEntity.itemListElement;
        assert.deepStrictEqual(items.map(item => item.position), items.map((_, i) => i + 1), 'index: ItemList positions must run 1..62 in order');
        assert.deepStrictEqual(items.map(item => item.url), indexLinks.map(file => SITE + file), 'index: ItemList urls must mirror the catalog card order');
        for (const item of items) {
            assert.strictEqual(item['@type'], 'ListItem', 'index: every ItemList element must be a ListItem');
            const file = item.url.slice(SITE.length);
            const title = stripTags(read(file).match(/<title>([\s\S]*?)<\/title>/)[1]);
            assert.strictEqual(item.name, title, `index: ItemList name for ${file} must equal its page title`);
        }
    });

    it('every game page loads Tailwind and Inter exactly once, after its preconnects, and index/404 load only style.css', function() {
        // Resource loading was standardised by the Inter-font polish run
        // (every game page loads Inter, not just Decay) but never guarded;
        // a dropped Tailwind script or font link would silently unstyle a
        // page, and a duplicate would double-load it.
        const tailwindScript = '<script src="https://cdn.tailwindcss.com"></script>';
        const interLink = '<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">';
        for (const file of gameFiles) {
            const html = read(file);
            assert.strictEqual(html.split(tailwindScript).length - 1, 1, `${file}: exactly one Tailwind CDN script required`);
            assert.strictEqual(html.split(interLink).length - 1, 1, `${file}: exactly one Inter stylesheet (400;500;600;700) required`);
            const order = [
                'rel="preconnect" href="https://cdn.tailwindcss.com"',
                'rel="preconnect" href="https://fonts.googleapis.com"',
                'rel="preconnect" href="https://fonts.gstatic.com"',
                tailwindScript,
                interLink,
            ].map(needle => html.indexOf(needle));
            assert.ok(order.every(pos => pos >= 0), `${file}: all preconnects, Tailwind and Inter must be present`);
            assert.deepStrictEqual(order, [...order].sort((a, b) => a - b), `${file}: preconnects must come before Tailwind, and Tailwind before Inter`);
            assert.ok(html.includes('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'), `${file}: fonts.gstatic.com preconnect must carry crossorigin (font files are CORS-fetched)`);
            assert.ok(!html.includes('href="style.css"'), `${file}: game pages must not load style.css (it belongs to index/404)`);
        }
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.strictEqual(html.split('<link rel="stylesheet" href="style.css">').length - 1, 1, `${file}: exactly one style.css stylesheet required`);
            assert.ok(!html.includes('cdn.tailwindcss.com"></script>'), `${file}: must not load the Tailwind CDN script`);
            assert.ok(!html.includes('css2?family=Inter'), `${file}: must not load Inter directly (style.css imports it)`);
        }
        // style.css imports Inter with the extra 300 weight its own
        // font-weight: 300 rule uses — game pages have no 300 rule.
        assert.ok(
            read('style.css').includes("@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');"),
            'style.css must import Inter (300;400;500;600;700;800) for index/404'
        );
    });

    it('every page has exactly one H1 and no duplicate id attributes', function() {
        // Heading and id structure was never guarded: a second H1 would
        // split the page outline (and break the title == H1 check's
        // assumption), and a duplicate id makes aria-labelledby,
        // getElementById and the #main-content skip-link target ambiguous.
        // Static source only — cells created at runtime are not in the HTML.
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            const h1Count = (html.match(/<h1[\s>]/g) || []).length;
            assert.strictEqual(h1Count, 1, `${file}: exactly one <h1> required, found ${h1Count}`);
            const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
            const duplicates = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
            assert.deepStrictEqual(duplicates, [], `${file}: duplicate id attributes: ${duplicates.join(', ')}`);
        }
    });

    it('every index card heading, Play link and description matches the linked game page meta description', function() {
        // The index cards were never guarded against the game pages they
        // link to: a renamed variant, a reworded card or an edited meta
        // description on either side would silently split the catalog's
        // name and blurb for a game from the page's own. Each card's
        // heading is the game's catalog name (Decay's page <title> is
        // "Tic-Tac-Toe: Decay", so the card name — not the title — is the
        // source here), its Play link text is "Play <name>", and the
        // linked page's meta description is exactly
        // "<name> — <card description> Play free in Tic Tac Pro."
        // (meta descriptions encode apostrophes as &#x27;).
        const cards = indexHtml.split(/<div class="game-card"[^>]*>/).slice(1);
        assert.strictEqual(cards.length, 62, 'index must carry exactly 62 game cards');
        const seen = [];
        for (const card of cards) {
            const heading = stripTags(card.match(/<h2>([\s\S]*?)<\/h2>/)[1]);
            const link = card.match(/<a href="([^"]+\.html)"[^>]*>([\s\S]*?)<\/a>/);
            assert.ok(link, `card "${heading}" must carry a Play link`);
            const [file, linkText] = [link[1], stripTags(link[2])];
            seen.push(file);
            assert.strictEqual(linkText, `Play ${heading}`, `${file}: Play link text must be "Play ${heading}"`);
            const description = stripTags(card.match(/<p>([\s\S]*?)<\/p>/)[1]);
            assert.ok(description.length > 0, `${file}: card description must not be empty`);
            const meta = read(file).match(/<meta name="description" content="([^"]+)"/)[1].replace(/&#x27;/g, "'");
            assert.strictEqual(
                meta,
                `${heading} — ${description} Play free in Tic Tac Pro.`,
                `${file}: meta description must be built from its index card heading and description`
            );
        }
        assert.deepStrictEqual([...seen].sort(), gameFiles, 'index cards must cover every game exactly once');
    });

    it('every index card has exactly one decorative SVG hidden from assistive tech, one heading, one description and one Play link', function() {
        // The index-card accessibility polish hid every card icon from
        // assistive tech (each card already has a heading, description
        // and a labelled Play link), but no guard covered the card
        // structure itself: a new card added without aria-hidden, or a
        // card losing its heading/description/Play link, would pass
        // every existing guard silently.
        const cards = indexHtml.split(/<div class="game-card"[^>]*>/).slice(1);
        assert.strictEqual(cards.length, 62, 'index must carry exactly 62 game cards');
        for (const rawCard of cards) {
            // The last card's split segment runs into the page footer,
            // so scope every count to the part before its Play link.
            const card = rawCard.split(/<a href="[^"]+\.html" class="play-button">/)[0];
            const heading = stripTags(card.match(/<h2>([\s\S]*?)<\/h2>/)[1]);
            const svgs = card.match(/<svg[^>]*>/g) || [];
            assert.strictEqual(svgs.length, 1, `card "${heading}": exactly one preview SVG required`);
            assert.ok(svgs[0].includes('aria-hidden="true"'), `card "${heading}": preview SVG must be aria-hidden="true"`);
            assert.ok(svgs[0].includes('focusable="false"'), `card "${heading}": preview SVG must be focusable="false"`);
            assert.strictEqual((card.match(/<h2>/g) || []).length, 1, `card "${heading}": exactly one <h2> required`);
            assert.strictEqual((card.match(/<p>/g) || []).length, 1, `card "${heading}": exactly one description <p> required`);
            const playLinks = [...rawCard.matchAll(/<a href="[^"]+\.html" class="play-button">/g)];
            assert.strictEqual(playLinks.length, 1, `card "${heading}": exactly one play-button link required`);
            assert.ok(/class="game-preview/.test(card), `card "${heading}": game-preview container required`);
        }
    });

    it('README Game Variations list mirrors the index cards in order, name and description', function() {
        // The README list was rewritten to cover all 50 variants in
        // index.html order, but only its file names and the count were
        // guarded: a reordered list, a renamed entry or a reworded
        // description on either side would silently split the README's
        // catalog from the live one. Entries are parsed only from the
        // Game Variations section (its intro mentions index.html, which
        // is not an entry).
        const cards = indexHtml.split(/<div class="game-card"[^>]*>/).slice(1);
        const expected = cards.map(card => ({
            file: card.match(/<a href="([^"]+\.html)"/)[1],
            name: stripTags(card.match(/<h2>([\s\S]*?)<\/h2>/)[1]),
            description: stripTags(card.match(/<p>([\s\S]*?)<\/p>/)[1]),
        }));
        const section = read('README.md').split('## Game Variations')[1].split(/\n## /)[0];
        assert.ok(section, 'README must carry a Game Variations section');
        const entries = [...section.matchAll(/\*\s+\*\*(.+?) \(`([^`]+\.html)`\)\*\*\s*\n\s+\*\s+([\s\S]+?)(?=\n\n|\n\*|\s*$)/g)]
            .map(m => ({ name: m[1], file: m[2], description: m[3].replace(/\s+/g, ' ').trim() }));
        assert.strictEqual(entries.length, 62, 'README Game Variations list must name exactly 62 variants');
        assert.deepStrictEqual(
            entries,
            expected.map(e => ({ name: e.name, file: e.file, description: e.description })),
            'README Game Variations entries must mirror the index cards in order, name and description'
        );
    });

    it('every page starts with the HTML5 doctype, declares UTF-8 and the exact viewport, and every target=_blank link is rel-hardened', function() {
        // The head guards above check only that a charset and a viewport
        // meta exist, not their values, and no guard covered the doctype
        // or the external footer links: a charset drift (e.g. to a legacy
        // encoding), a viewport change (e.g. maximum-scale, which blocks
        // pinch-zoom and hurts accessibility), a missing doctype
        // (quirks mode) or a target="_blank" link without
        // rel="noopener noreferrer" (reverse tabnabbing) would pass
        // silently. The only http:// references allowed are the SVG XML
        // namespace and the URL-encoded favicon data URI, never a
        // fetched resource.
        let blankLinks = 0;
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            assert.ok(html.startsWith('<!DOCTYPE html>'), `${file}: must start with the HTML5 doctype`);
            assert.ok(html.includes('<meta charset="UTF-8">'), `${file}: charset must be exactly UTF-8`);
            assert.ok(
                html.includes('<meta name="viewport" content="width=device-width, initial-scale=1.0">'),
                `${file}: viewport must be exactly width=device-width, initial-scale=1.0 (no zoom-blocking directives)`
            );
            for (const tag of html.match(/<a [^>]*>/g) || []) {
                if (tag.includes('target="_blank"')) {
                    blankLinks += 1;
                    assert.ok(tag.includes('rel="noopener noreferrer"'), `${file}: target="_blank" link must carry rel="noopener noreferrer": ${tag}`);
                    assert.ok(/href="https:\/\//.test(tag), `${file}: target="_blank" link must be HTTPS: ${tag}`);
                }
            }
            const insecure = [...html.matchAll(/http:\/\/[^\s"']+/g)].map(m => m[0])
                .filter(url => url !== 'http://www.w3.org/2000/svg' && !url.startsWith('http://www.w3.org/2000/svg\''));
            assert.deepStrictEqual(insecure, [], `${file}: insecure http:// references must be only the SVG namespace: ${insecure.join(', ')}`);
        }
        assert.strictEqual(blankLinks, 4, 'exactly 4 target="_blank" links exist (Sounny + Contribute footers on index and 404)');
    });

    it('every page has exactly one title/html/head/body, a unique meta description, and no empty link or button', function() {
        // Document structure and accessible names were never guarded: a
        // second <title> or <body>, a duplicated meta description (which
        // would blur two variants in search results), or a link/button
        // with no text and no aria-label (invisible to screen readers)
        // would pass every existing guard silently. Static source only —
        // cells and other runtime elements are created by script.
        const descriptions = new Map();
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            for (const tag of ['title', 'html', 'head', 'body']) {
                const opens = (html.match(new RegExp(`<${tag}[\\s>]`, 'g')) || []).length;
                const closes = (html.match(new RegExp(`</${tag}>`, 'g')) || []).length;
                assert.strictEqual(opens, 1, `${file}: exactly one <${tag}> required, found ${opens}`);
                assert.strictEqual(closes, 1, `${file}: exactly one </${tag}> required, found ${closes}`);
            }
            const description = html.match(/<meta name="description" content="([^"]+)"/);
            assert.ok(description, `${file}: meta description required`);
            assert.ok(!descriptions.has(description[1]), `${file}: meta description duplicates ${descriptions.get(description[1])}`);
            descriptions.set(description[1], file);
            for (const match of html.matchAll(/<a\s([^>]*)>([\s\S]*?)<\/a>/g)) {
                assert.ok(/(?:^|\s)href="[^"]+"/.test(match[1]), `${file}: every link must carry an href: <a ${match[1]}>`);
                assert.ok(stripTags(match[2]).length > 0 || /aria-label="[^"]+"/.test(match[1]), `${file}: link must have visible text or an aria-label: <a ${match[1]}>`);
            }
            for (const match of html.matchAll(/<button\s([^>]*)>([\s\S]*?)<\/button>/g)) {
                assert.ok(stripTags(match[2]).length > 0 || /aria-label="[^"]+"/.test(match[1]), `${file}: button must have visible text or an aria-label: <button ${match[1]}>`);
            }
        }
        assert.strictEqual(descriptions.size, 64, 'all 64 pages must carry distinct meta descriptions');
    });

    it('every page title, H1 and keywords are unique across all 64 pages', function() {
        // Only meta descriptions were guarded for uniqueness; a copied
        // page that kept its donor's title, H1 or keywords would blur
        // two variants in search results and screen-reader outlines
        // while passing every other guard.
        const seen = { title: new Map(), h1: new Map(), keywords: new Map() };
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            const values = {
                title: stripTags(html.match(/<title>([\s\S]*?)<\/title>/)[1]),
                h1: stripTags(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)[1]),
                keywords: html.match(/<meta name="keywords" content="([^"]+)"/)[1],
            };
            for (const [field, value] of Object.entries(values)) {
                assert.ok(!seen[field].has(value), `${file}: ${field} "${value}" duplicates ${seen[field].get(value)}`);
                seen[field].set(value, file);
            }
        }
        for (const field of Object.keys(seen)) {
            assert.strictEqual(seen[field].size, 64, `all 64 pages must carry distinct ${field} values`);
        }
    });

    it('AGENTS_IDEAS.md Existing list names every variant exactly once, by its title or catalog name', function() {
        // AGENTS_IDEAS.md is the agents' variant backlog/reference and
        // was never guarded against the collection: a new variant added
        // without moving it to Existing (or a rename on only one side)
        // would leave the reference list silently incomplete. Each entry
        // must match a game's page <title> or its index card heading —
        // Decay's title is "Tic-Tac-Toe: Decay" while its catalog and
        // Existing name is "Tic Tac Decay", so either source counts.
        const ideas = read('AGENTS_IDEAS.md');
        const existingSection = ideas.split('### Existing Variants (Reference)')[1];
        assert.ok(existingSection, 'AGENTS_IDEAS.md must carry an Existing Variants section');
        const entries = existingSection.split(/\r?\n/)
            .filter(line => line.trim().startsWith('*'))
            .map(line => line.replace(/^\s*\*\s*/, '').trim())
            .filter(Boolean);
        assert.strictEqual(entries.length, 62, 'Existing list must name exactly 62 variants');
        assert.strictEqual(new Set(entries).size, 62, 'Existing list entries must be unique');
        const cards = indexHtml.split(/<div class="game-card"[^>]*>/).slice(1);
        const cardNameByFile = new Map(cards.map(card => [
            card.match(/<a href="([^"]+\.html)"/)[1],
            stripTags(card.match(/<h2>([\s\S]*?)<\/h2>/)[1]),
        ]));
        for (const file of gameFiles) {
            const title = stripTags(read(file).match(/<title>([\s\S]*?)<\/title>/)[1]);
            assert.ok(
                entries.includes(title) || entries.includes(cardNameByFile.get(file)),
                `${file}: neither its title "${title}" nor its catalog name "${cardNameByFile.get(file)}" appears in the AGENTS_IDEAS.md Existing list`
            );
        }
        const knownNames = new Set(gameFiles.flatMap(file => [
            stripTags(read(file).match(/<title>([\s\S]*?)<\/title>/)[1]),
            cardNameByFile.get(file),
        ]));
        for (const entry of entries) {
            assert.ok(knownNames.has(entry), `AGENTS_IDEAS.md Existing entry "${entry}" must name a real variant`);
        }
    });

    it('every playable game page gives its cells keyboard support (button role, focus, label, Enter/Space activation)', function() {
        // Keyboard support was added page by page (the last 8 pages in
        // the 2026-12-14 keyboard polish run) but no guard covered it:
        // a new or edited page whose cells lost their role, focusability,
        // label or Enter/Space activation would pass every existing
        // guard silently, leaving the game mouse-only. Two activation
        // styles exist in the collection and both count: a keydown
        // listener on each cell that clicks it, and a delegated keydown
        // listener on the board that plays the focused cell. Trio and
        // Twin set focus via the tabIndex property instead of
        // setAttribute. 3D Pro is the one exclusion: it is a WebGL
        // canvas game with no DOM cells, as in the keyboard polish run.
        const playable = gameFiles.filter(file => file !== 'tic-tac-3d-pro.html');
        assert.strictEqual(playable.length, 61, 'exactly 61 DOM-cell game pages must carry keyboard support (62 variants, 3D Pro excluded)');
        for (const file of playable) {
            const html = read(file);
            assert.ok(/setAttribute\(['"]role['"],?\s*['"]button['"]\)/.test(html), `${file}: cells must carry role="button"`);
            assert.ok(/setAttribute\(['"]tabindex['"],|\.tabIndex\s*=\s*0/.test(html), `${file}: cells must be focusable (tabindex 0)`);
            assert.ok(/setAttribute\(['"]aria-label['"]/.test(html), `${file}: cells must carry an aria-label set at render`);
            const keydownStarts = [...html.matchAll(/addEventListener\(['"]keydown['"]/g)].map(m => m.index);
            const activation = keydownStarts.some(start => {
                const snippet = html.slice(start, start + 400);
                return snippet.includes('Enter')
                    && (snippet.includes("' '") || snippet.includes('" "'))
                    && (snippet.includes('.click()') || snippet.includes('handleCellClick') || snippet.includes('handleClick'));
            });
            assert.ok(activation, `${file}: a keydown listener must activate the focused cell on Enter/Space`);
        }
    });

    it('every game page has exactly one reset or start control', function() {
        // Every variant's own suite exercises reset in jsdom, but no
        // catalog guard covered the control itself: a page whose Reset
        // button was renamed, duplicated or dropped would leave a game
        // that cannot be restarted without reloading, and only that
        // variant's suite (if it happened to click the exact label)
        // could notice. 49 pages carry exactly one "Reset" / "Reset
        // Game" button; 3D Pro is the sole exception — its single
        // "Start Game" button starts the game and is relabelled by its
        // reset flow, as documented in its own suite.
        assert.strictEqual(gameFiles.length, 62);
        for (const file of gameFiles) {
            const html = read(file);
            const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)]
                .map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
            const controls = buttons.filter(text => text === 'Reset' || text === 'Reset Game' || text === 'Start Game');
            assert.strictEqual(controls.length, 1, `${file}: exactly one Reset/Reset Game/Start Game button required, got ${JSON.stringify(buttons)}`);
            if (file === 'tic-tac-3d-pro.html') {
                assert.strictEqual(controls[0], 'Start Game', `${file}: 3D Pro's restart control must be its Start Game button`);
            } else {
                assert.ok(controls[0] === 'Reset' || controls[0] === 'Reset Game', `${file}: restart control must be Reset or Reset Game, got "${controls[0]}"`);
            }
        }
    });

    it('every game page mode selection matches its Change Mode control and its footer Return to Menu link', function() {
        // No catalog guard covered the exit controls: the earlier
        // link-back test only checked that *some* index.html link
        // exists, and the mode/group guards never checked the button
        // that returns to the mode picker. A page that lost its
        // Change Mode button would trap players in the chosen mode,
        // and a renamed or duplicated Return link would break the
        // consistent footer navigation. The 47 pages with a
        // #modeSelection region each carry exactly one "Change Mode"
        // button; the 3 without one (Eclipse, Trivia, 3D Pro) carry
        // none. Every game page carries exactly one footer link to
        // index.html whose text is exactly "Return to Menu".
        assert.strictEqual(gameFiles.length, 62);
        let withMode = 0;
        for (const file of gameFiles) {
            const html = read(file);
            const buttons = [...html.matchAll(/<button[^>]*>([\s\S]*?)<\/button>/g)]
                .map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
            const changeMode = buttons.filter(text => text === 'Change Mode');
            if (html.includes('id="modeSelection"')) {
                withMode += 1;
                assert.strictEqual(changeMode.length, 1, `${file}: page with #modeSelection must have exactly one Change Mode button, got ${JSON.stringify(buttons)}`);
            } else {
                assert.strictEqual(changeMode.length, 0, `${file}: page without #modeSelection must have no Change Mode button`);
            }
            const returnLinks = [...html.matchAll(/<a[^>]*href="index\.html"[^>]*>([\s\S]*?)<\/a>/g)]
                .map(m => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
            assert.deepStrictEqual(returnLinks, ['Return to Menu'], `${file}: exactly one Return to Menu link to index.html required, got ${JSON.stringify(returnLinks)}`);
            const footer = html.match(/<footer[\s\S]*?<\/footer>/);
            assert.ok(footer && footer[0].includes('href="index.html"'), `${file}: the Return to Menu link must live inside the footer`);
        }
        assert.strictEqual(withMode, 59, `expected 59 pages with #modeSelection, got ${withMode}`);
    });

    it('manifest.webmanifest is valid and every icon and shortcut it names exists or resolves', function() {
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.strictEqual(manifest.name, 'Tic Tac Pro');
        for (const icon of manifest.icons) {
            const iconPath = path.join(root, icon.src);
            assert.ok(fs.existsSync(iconPath), `manifest icon ${icon.src} must exist`);
            assert.ok(['any', 'maskable', 'monochrome'].includes(icon.purpose), `manifest icon ${icon.src} purpose must be a valid purpose, got ${icon.purpose}`);
            if (icon.type === 'image/png') {
                const png = fs.readFileSync(iconPath);
                assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, `manifest icon ${icon.src} declared sizes must match the PNG dimensions`);
            } else {
                assert.strictEqual(icon.type, 'image/svg+xml', `manifest icon ${icon.src} must be PNG or SVG, got ${icon.type}`);
                assert.strictEqual(icon.sizes, 'any', `manifest SVG icon ${icon.src} must declare sizes "any"`);
            }
        }
        const shortcutUrls = (manifest.shortcuts || []).map(s => s.url);
        assert.ok(shortcutUrls.length >= 1, 'manifest must declare at least one shortcut');
        for (const url of shortcutUrls) {
            assert.ok(url.startsWith(SITE), `shortcut ${url} must be on the canonical site`);
            const file = url.slice(SITE.length);
            assert.ok(gameFiles.includes(file), `shortcut ${url} must name a real game page`);
        }
        for (const shortcut of manifest.shortcuts || []) {
            assert.ok(shortcut.short_name, `shortcut ${shortcut.name} must declare a short_name for shortcut menus`);
            assert.ok(shortcut.short_name.length < shortcut.name.length, `shortcut ${shortcut.name} short_name must be shorter than its name`);
            assert.ok(Array.isArray(shortcut.icons) && shortcut.icons.length >= 1, `shortcut ${shortcut.name} must declare at least one icon`);
            for (const icon of shortcut.icons) {
                const iconPath = path.join(root, icon.src);
                assert.ok(fs.existsSync(iconPath), `shortcut ${shortcut.name} icon ${icon.src} must exist`);
                assert.strictEqual(icon.type, 'image/png', `shortcut ${shortcut.name} icon ${icon.src} must be image/png`);
                const png = fs.readFileSync(iconPath);
                assert.strictEqual(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, `shortcut ${shortcut.name} icon ${icon.src} declared sizes must match the PNG dimensions`);
            }
        }
    });

    it('every manifest shortcut name and description matches its game page title and index card', function() {
        // Shortcut names/descriptions were copied from the catalog when
        // the manifest gained shortcuts, but no guard covered them: the
        // Classic and Ultimate descriptions had already drifted to a
        // truncated first sentence of their card descriptions, so an
        // installed app's shortcut menu described two games differently
        // from the site itself. Each shortcut's name must equal its
        // linked page's <title>, its description must equal that game's
        // index card description exactly, and its short_name must be
        // the name's final word (Classic / Ultimate / Quantum).
        const manifest = JSON.parse(read('manifest.webmanifest'));
        assert.strictEqual(manifest.shortcuts.length, 3, 'manifest must declare exactly 3 shortcuts');
        const cards = indexHtml.split(/<div class="game-card"[^>]*>/).slice(1);
        const cardByFile = new Map(cards.map(card => [
            card.match(/<a href="([^"]+\.html)"/)[1],
            {
                name: stripTags(card.match(/<h2>([\s\S]*?)<\/h2>/)[1]),
                description: stripTags(card.match(/<p>([\s\S]*?)<\/p>/)[1]),
            },
        ]));
        for (const shortcut of manifest.shortcuts) {
            assert.ok(shortcut.url.startsWith(SITE), `shortcut ${shortcut.name}: url must be on the canonical site`);
            const file = shortcut.url.slice(SITE.length);
            const card = cardByFile.get(file);
            assert.ok(card, `shortcut ${shortcut.name}: url must name an index card game (${file})`);
            const title = stripTags(read(file).match(/<title>([\s\S]*?)<\/title>/)[1]);
            assert.strictEqual(shortcut.name, title, `shortcut for ${file}: name must equal the page title`);
            assert.strictEqual(shortcut.name, card.name, `shortcut for ${file}: name must equal its index card heading`);
            assert.strictEqual(shortcut.description, card.description, `shortcut for ${file}: description must equal its index card description exactly`);
            assert.strictEqual(shortcut.short_name, shortcut.name.split(' ').pop(), `shortcut for ${file}: short_name must be the final word of its name`);
        }
    });

    it('no page uses an inline event-handler attribute or a javascript: URL', function() {
        // Every page wires its behaviour with addEventListener in its
        // script block; no page has ever carried an inline on* handler
        // or a javascript: href/src, but nothing guarded that, so a
        // future variant copied from an outside template could silently
        // introduce one (an XSS / CSP regression on a purely static
        // site). All 53 pages (index + 50 games + 404.html) must stay
        // free of both.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const handlers = [...html.matchAll(/\s(on[a-z]+)\s*=/gi)].map(m => m[1]);
            assert.deepStrictEqual(handlers, [], `${file}: no inline event-handler attributes allowed, found ${handlers.join(', ')}`);
            assert.ok(!/(?:href|src)\s*=\s*"\s*javascript:/i.test(html), `${file}: no javascript: URL allowed`);
        }
    });

    it('every page carries each singleton head element exactly once (404.html has no canonical by design)', function() {
        // Singleton head elements were only checked for presence (or a
        // first match), never for duplication: a page template copied
        // with its head pasted twice would carry two canonicals, two
        // descriptions or two viewports, and browsers/crawlers would
        // pick one unpredictably while every presence guard still
        // passed. 404.html is the one intentional exception for the
        // canonical link only (a noindex error page must not declare
        // one, guarded above); every other singleton applies to it too.
        const singletons = [
            ['<meta charset=', 'charset'],
            ['<meta name="viewport"', 'viewport meta'],
            ['<meta name="description"', 'description meta'],
            ['<meta name="theme-color"', 'theme-color meta'],
            ['<link rel="manifest"', 'manifest link'],
            ['<link rel="canonical"', 'canonical link'],
        ];
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            for (const [needle, label] of singletons) {
                const count = html.split(needle).length - 1;
                const expected = (file === '404.html' && label === 'canonical link') ? 0 : 1;
                assert.strictEqual(count, expected, `${file}: exactly ${expected} ${label} required, found ${count}`);
            }
            const metaNames = [...html.matchAll(/<meta (?:name|property)="([^"]+)"/g)].map(m => m[1]);
            const duplicates = [...new Set(metaNames.filter((name, i) => metaNames.indexOf(name) !== i))];
            assert.deepStrictEqual(duplicates, [], `${file}: duplicate meta name/property values: ${duplicates.join(', ')}`);
        }
    });

    it('every aria reference resolves, no page uses a positive tabindex, and every image carries alt text', function() {
        // Accessibility references must point at real elements: a
        // dangling aria-labelledby/describedby/controls/owns id leaves
        // a screen reader with no label at all. A positive tabindex
        // breaks the natural tab order (only -1 for the skip-link
        // target and 0 for playable cells are used here), and an
        // <img> without an alt attribute is announced by filename.
        // Pre-audit: all 42 aria references (the result-modal labels)
        // resolve, static tabindex values are only -1, and no page
        // uses <img> at all — this guards all three against drift.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
            for (const attr of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns']) {
                for (const m of html.matchAll(new RegExp(attr + '="([^"]+)"', 'g'))) {
                    for (const token of m[1].split(/\s+/).filter(Boolean)) {
                        assert.ok(ids.has(token), `${file}: ${attr} references missing id "${token}"`);
                    }
                }
            }
            for (const m of html.matchAll(/\stabindex="(-?\d+)"/g)) {
                assert.ok(parseInt(m[1], 10) <= 0, `${file}: no positive tabindex allowed, found ${m[1]}`);
            }
            for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
                assert.ok(/\salt\s*=/.test(m[0]), `${file}: every <img> must carry an alt attribute`);
            }
        }
    });

    it('every external script and stylesheet comes from the known CDN allowlist, and no page embeds frames or objects', function() {
        // External resources were standardised (Tailwind CDN + Inter on
        // game pages, local style.css on index/404, Three.js only on
        // 3D Pro) but never allowlisted: a future variant copied from
        // an outside template could silently load a script or stylesheet
        // from an arbitrary origin — a supply-chain and privacy
        // regression on a purely static site — while every existing
        // guard still passed. Pre-audit: all 53 pages already comply.
        const tailwind = 'https://cdn.tailwindcss.com';
        const inter = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
        const threeModule = 'https://cdn.jsdelivr.net/npm/three@0.152.2/build/three.module.js';
        const orbitControls = 'https://cdn.jsdelivr.net/npm/three@0.152.2/examples/jsm/controls/OrbitControls.js';
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const isGame = gameFiles.includes(file);
            const scriptSrcs = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
            // Every page carries the site's Google Analytics tag
            // (G-8JGCM2H8Y4, from main, 2026-12) as its first script;
            // game pages then load the Tailwind CDN.
            const ga = 'https://www.googletagmanager.com/gtag/js?id=G-8JGCM2H8Y4';
            const expectedScripts = isGame ? [ga, tailwind] : [ga];
            assert.deepStrictEqual(scriptSrcs, expectedScripts, `${file}: external scripts must be ${isGame ? 'exactly the Tailwind CDN' : JSON.stringify(expectedScripts)}, got ${JSON.stringify(scriptSrcs)}`);
            const sheetHrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)]
                .map(tag => (tag[0].match(/href="([^"]+)"/) || [])[1])
                .filter(href => href && /^https?:/.test(href));
            assert.deepStrictEqual(sheetHrefs, isGame ? [inter] : [], `${file}: external stylesheets must be ${isGame ? 'exactly Inter' : 'none'}, got ${JSON.stringify(sheetHrefs)}`);
            assert.ok(!/<(?:iframe|object|embed)\b/i.test(html), `${file}: no iframe/object/embed allowed`);
            const jsdelivr = [...html.matchAll(/https:\/\/cdn\.jsdelivr\.net\/[^\s"'<]+/g)].map(m => m[0]);
            if (file === 'tic-tac-3d-pro.html') {
                assert.deepStrictEqual([...new Set(jsdelivr)].sort(), [orbitControls, threeModule].sort(), `${file}: 3D Pro may load only its two pinned Three.js modules from jsdelivr`);
            } else {
                assert.deepStrictEqual(jsdelivr, [], `${file}: no jsdelivr resources allowed outside 3D Pro`);
            }
        }
    });

    it('every page carries the Google Analytics tag exactly once, with the shared measurement ID', function() {
        // The standing rule is that every page of the site carries GA.
        // The tag arrived on main with index.html only (2026-12); the
        // 2026-12-22 polish run added the identical snippet to the 53
        // game pages and 404.html. A dropped or duplicated tag, or a
        // mistyped ID on one page, would silently lose that page's
        // traffic or split it into another property.
        const loader = '<script async src="https://www.googletagmanager.com/gtag/js?id=G-8JGCM2H8Y4"></script>';
        const config = "gtag('config', 'G-8JGCM2H8Y4');";
        for (const file of [...allFiles, '404.html']) {
            const html = read(file);
            assert.strictEqual(html.split(loader).length - 1, 1, `${file}: exactly one GA loader script required`);
            assert.strictEqual(html.split(config).length - 1, 1, `${file}: exactly one GA config call for G-8JGCM2H8Y4 required`);
            assert.ok(html.indexOf(loader) < html.indexOf('<meta charset'), `${file}: GA tag must come before the charset meta (right after <head>, as on index)`);
        }
    });

    it('every skip link has its exact wording and form, every game noscript notice is the shared wording, and every game page has exactly one style block', function() {
        // The skip-link and noscript polish runs were guarded only for
        // presence (href/id and a bare <noscript tag): a reworded or
        // restyled copy-in on one page — or a second <style> block
        // splitting a page's rules — would have passed every existing
        // guard while breaking the shared pattern. The wording is
        // load-bearing: "Skip to game" (singular) lands on a game,
        // "Skip to games" (plural) lands on the catalog, and the
        // noscript paragraph is inline-styled because the Tailwind
        // CDN is itself JavaScript and cannot style it with JS off.
        // Index/404 are static and work without JS, so they must NOT
        // carry a noscript notice. Pre-audit: all 53 pages comply.
        const gameSkip = '<a href="#main-content" class="skip-link">Skip to game</a>';
        const catalogSkip = '<a href="#main-content" class="skip-link">Skip to games</a>';
        const noscript = '<noscript><p style="text-align:center;padding:1rem;margin:1rem auto;max-width:28rem;background:#1e293b;color:#f1f5f9;border:1px solid #38bdf8;border-radius:0.5rem;font-family:system-ui,sans-serif;">This game needs JavaScript enabled to play. Please enable JavaScript and reload the page.</p></noscript>';
        for (const file of gameFiles) {
            const html = read(file);
            assert.ok(html.includes(gameSkip), `${file}: skip link must be exactly ${gameSkip}`);
            assert.ok(html.includes(noscript), `${file}: noscript notice must be the shared inline-styled wording`);
            assert.strictEqual((html.match(/<style[\s>]/g) || []).length, 1, `${file}: exactly one <style> block required`);
            assert.ok(html.includes('.skip-link'), `${file}: style block must carry the .skip-link rule`);
        }
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.ok(html.includes(catalogSkip), `${file}: skip link must be exactly ${catalogSkip}`);
            assert.ok(!html.includes('<noscript'), `${file}: static page must not carry a noscript notice (it works without JavaScript)`);
            assert.strictEqual((html.match(/<style[\s>]/g) || []).length, 0, `${file}: no inline <style> block (styling comes from style.css)`);
        }
        assert.ok(read('style.css').includes('.skip-link'), 'style.css must carry the .skip-link rule for index/404');
    });

    it('every page is a well-ordered document: charset early, title inside head, body after head, and exactly one closing body/html at the end', function() {
        // The document-structure guard counted opening <title>/<html>/
        // <head>/<body> tags only: a page with a missing or duplicated
        // closing tag, a title outside the head, or a charset declared
        // too late for a parser to honour it (the HTML spec requires
        // the encoding declaration within the first 1024 bytes) would
        // have passed every existing guard. Pre-audit: all 53 pages
        // already comply (charset at byte ~60, single closings,
        // documents end with </html>).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.strictEqual((html.match(/<\/head>/g) || []).length, 1, `${file}: exactly one </head> required`);
            assert.strictEqual((html.match(/<\/body>/g) || []).length, 1, `${file}: exactly one </body> required`);
            assert.strictEqual((html.match(/<\/html>/g) || []).length, 1, `${file}: exactly one </html> required`);
            assert.ok(html.trimEnd().endsWith('</html>'), `${file}: document must end with </html>`);
            const charsetAt = html.indexOf('charset');
            assert.ok(charsetAt >= 0 && charsetAt < 1024, `${file}: charset must be declared within the first 1024 bytes (found at ${charsetAt})`);
            const headOpen = html.indexOf('<head>');
            const headClose = html.indexOf('</head>');
            const titleAt = html.indexOf('<title>');
            assert.ok(headOpen < titleAt && titleAt < headClose, `${file}: <title> must sit inside <head>`);
            assert.ok(headClose < html.indexOf('<body'), `${file}: <body> must follow </head>`);
            assert.ok(html.indexOf('</body>') < html.indexOf('</html>'), `${file}: </body> must precede </html>`);
        }
    });

    it('no page uses a form, and the only form controls are the index catalog search, category and sort', function() {
        // Every game is driven by buttons and clickable cells wired
        // with addEventListener; the type="button" guard exists
        // precisely because a button's default type is "submit".
        // A <form> (or a stray form control) copied in from a
        // template would submit and reload the page mid-game and
        // lose the board state. The one deliberate exception is the
        // index catalog tools: a single type="search" input and the
        // category and sort <select>s, all outside any form, filtering and
        // reordering the static cards in place (behaviour covered by
        // tests/catalog-search.test.js).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            for (const tag of ['form', 'textarea']) {
                assert.ok(!new RegExp(`<${tag}[\\s>]`, 'i').test(html), `${file}: no <${tag}> element allowed`);
            }
            const selects = [...html.matchAll(/<select[^>]*>/gi)].map(m => m[0]);
            if (file === 'index.html') {
                assert.strictEqual(selects.length, 2, `index.html: exactly two selects (catalog category and sort), got ${selects.length}`);
                assert.ok(selects[0].includes('id="gameCategory"'), `index.html: the first select must be the catalog category, got ${selects[0]}`);
                assert.ok(selects[1].includes('id="gameSort"'), `index.html: the second select must be the catalog sort, got ${selects[1]}`);
                assert.ok(html.includes('<label for="gameCategory">'), 'index.html: the catalog category must have a label');
                assert.ok(html.includes('<label for="gameSort">'), 'index.html: the catalog sort must have a label');
            } else {
                assert.deepStrictEqual(selects, [], `${file}: no <select> element allowed`);
            }
            const inputs = [...html.matchAll(/<input[^>]*>/gi)].map(m => m[0]);
            if (file === 'index.html') {
                assert.strictEqual(inputs.length, 1, `index.html: exactly one input (the catalog search), got ${inputs.length}`);
                assert.ok(inputs[0].includes('id="gameSearch"') && inputs[0].includes('type="search"'), `index.html: the only input must be the catalog search, got ${inputs[0]}`);
                assert.ok(html.includes('<label for="gameSearch">'), 'index.html: the catalog search must have a label');
            } else {
                assert.deepStrictEqual(inputs, [], `${file}: no <input> element allowed`);
            }
        }
    });

    it('every page heading hierarchy starts with its H1 and never skips a level', function() {
        // The single-H1 guard counted H1s only: a page whose first
        // heading was an H2, or that jumped H1 -> H3, would have passed
        // every existing guard while breaking the heading outline
        // screen readers navigate by. Pre-audit: all 53 pages comply
        // (first heading is the H1; levels only ever rise by one,
        // H1 -> H2, and fall freely).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const levels = [...html.matchAll(/<h([1-6])\b/g)].map(m => Number(m[1]));
            assert.ok(levels.length >= 1, `${file}: at least one heading required`);
            assert.strictEqual(levels[0], 1, `${file}: first heading must be the H1 (found h${levels[0]})`);
            for (let i = 1; i < levels.length; i++) {
                assert.ok(levels[i] <= levels[i - 1] + 1, `${file}: heading ${i + 1} skips a level (h${levels[i - 1]} -> h${levels[i]})`);
            }
        }
    });

    it('no page uses an obsolete or deprecated HTML element', function() {
        // Presentational and frame-era elements (<center>, <font>,
        // <marquee>, <blink>, <frameset>/<frame>, <applet>, <strike>,
        // <tt>, <big>, <basefont>, <acronym>, <dir>, <noframes>,
        // <isindex>, <keygen>, <listing>, <xmp>, <plaintext>) are
        // obsolete in HTML5: browsers render them inconsistently,
        // assistive tech handles them poorly, and a template copied
        // in from elsewhere could introduce one without any existing
        // guard noticing — styling here is Tailwind/CSS and layout
        // is flex/grid throughout. Pre-audit: all 53 pages already
        // comply (none of these elements appear anywhere).
        const obsolete = ['center', 'font', 'marquee', 'blink', 'frameset', 'frame', 'applet', 'basefont', 'big', 'strike', 'tt', 'dir', 'acronym', 'noframes', 'isindex', 'keygen', 'listing', 'plaintext', 'xmp', 'nextid', 'rb', 'rtc'];
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            for (const tag of obsolete) {
                assert.ok(!new RegExp(`<${tag}[\\s/>]`, 'i').test(html), `${file}: no obsolete <${tag}> element allowed`);
            }
        }
    });

    it('no page uses a dead anchor or placeholder filler text', function() {
        // A href="#" or href="" link looks clickable but goes nowhere
        // (or reloads the page), and lorem-ipsum filler would mean a
        // page shipped unfinished — neither is caught by the broken-
        // link guard, which skips fragment-only refs, or by the
        // empty-link guard, which only checks for visible text.
        // Pre-audit: all 53 pages already comply (no dead anchors,
        // no lorem ipsum anywhere).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/href\s*=\s*["']#["']/i.test(html), `${file}: no dead href="#" anchor allowed`);
            assert.ok(!/href\s*=\s*["']["']/i.test(html), `${file}: no empty href allowed`);
            assert.ok(!/lorem\s+ipsum/i.test(html), `${file}: no lorem ipsum placeholder text allowed`);
        }
    });

    it('no page carries an unfinished-work marker or a deprecated presentational attribute', function() {
        // A TODO/FIXME/XXX/HACK marker or a "coming soon" note left in
        // a shipped page means unfinished work reached the live site,
        // and deprecated presentational attributes (bgcolor, align,
        // valign, cellpadding, cellspacing) belong in CSS, not markup
        // — styling here is Tailwind/CSS throughout. Neither is caught
        // by the dead-anchor guard (different placeholder family) or
        // the obsolete-element guard (elements, not attributes).
        // Pre-audit: all 53 pages already comply (no markers, no
        // deprecated presentational attributes anywhere).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\b(TODO|FIXME|XXX|HACK)\b/.test(html), `${file}: no unfinished-work marker (TODO/FIXME/XXX/HACK) allowed`);
            assert.ok(!/coming\s+soon/i.test(html), `${file}: no "coming soon" placeholder text allowed`);
            assert.ok(!/\s(bgcolor|align|valign|cellpadding|cellspacing)\s*=/i.test(html), `${file}: no deprecated presentational attribute allowed`);
        }
    });

    it('every fragment link resolves to an element id in its target page', function() {
        // The broken-link guard checks that local href targets exist
        // as files but skips fragment-only refs, and the dead-anchor
        // guard only bans the empty "#" form: a link to "#missing" or
        // "page.html#missing" would pass both while landing nowhere.
        // The skip links are the live case (53 fragment hrefs, all
        // "#main-content"); this guard resolves every fragment —
        // same-page or cross-page — against the ids of its target
        // page. Pre-audit: all 53 fragment hrefs already resolve.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const idsIn = (target) => new Set([...read(target).matchAll(/id="([^"]+)"/g)].map(m => m[1]));
            for (const m of html.matchAll(/href="([^"]*#[^"]*)"/g)) {
                const href = m[1];
                if (/^(https?:|data:|mailto:)/i.test(href)) continue;
                const [page, frag] = href.split('#');
                if (!frag) continue;
                const target = page || file;
                assert.ok(fs.existsSync(path.join(root, target)), `${file}: fragment link target ${target} must exist`);
                assert.ok(idsIn(target).has(frag), `${file}: fragment #${frag} must resolve to an id in ${target}`);
            }
        }
    });

    it('every page uses LF line endings and ends with a single trailing newline after </html>', function() {
        // File-ending hygiene was never guarded: 4 game pages (Blitz,
        // Classic, Time, Two) ended at "</html>" with no final newline,
        // unlike the other 48 pages — a missing final newline makes
        // POSIX tools and some diff/concat pipelines treat the last
        // line as incomplete, and a CRLF sneaking in from a Windows
        // editor would rewrite every line of a page in one diff.
        // This run added the missing newline to those 4 pages and
        // refreshed their sitemap lastmod dates to match.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const raw = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!raw.includes('\r'), `${file}: no CR/CRLF line endings allowed (LF only)`);
            assert.ok(raw.endsWith('</html>\n'), `${file}: must end with "</html>" followed by a newline`);
            assert.ok(!raw.endsWith('\n\n'), `${file}: must end with exactly one trailing newline, not a blank line`);
        }
    });

    it('no page or shared stylesheet carries trailing whitespace or tab characters', function() {
        // Trailing whitespace was never guarded: 328 lines across all
        // 53 pages and style.css carried it (whitespace-only blank lines
        // in style blocks, plus stray spaces at line ends in a handful
        // of older game scripts). It bloats diffs, makes later edits
        // look like they touch unrelated lines, and a tab sneaking in
        // would fight the space indentation used everywhere else.
        // This run stripped every trailing space/tab; no page uses a
        // <pre> block, so no content depends on trailing whitespace.
        for (const file of ['index.html', '404.html', 'style.css', ...gameFiles]) {
            const raw = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!raw.includes('\t'), `${file}: no tab characters allowed (space indentation only)`);
            raw.split('\n').forEach((line, i) => {
                assert.strictEqual(line, line.trimEnd(), `${file}:${i + 1}: no trailing whitespace allowed`);
            });
        }
    });

    it('every repo text file uses LF, a single final newline and no trailing whitespace, and humans.txt is not stale', function() {
        // The two hygiene guards above covered only the HTML pages and
        // style.css: AGENTS_WORKFLOW.md still carried trailing whitespace
        // on 2 lines, and humans.txt still said "Last update: 2026-12-17"
        // two days after the site last changed. This guard extends the
        // same hygiene to every root text/config file and ties the
        // humans.txt date to the newest sitemap lastmod, so a future
        // site-wide polish must refresh it in the same commit.
        const textFiles = ['README.md', 'AGENTS.md', 'AGENTS_IDEAS.md', 'AGENTS_STYLE_GUIDE.md', 'AGENTS_WORKFLOW.md', 'humans.txt', 'security.txt', 'robots.txt', 'sitemap.xml', 'manifest.webmanifest', 'browserconfig.xml', 'opensearch.xml', 'package.json', 'package-lock.json', 'style.css', 'LICENSE', path.join('.well-known', 'security.txt')];
        for (const file of textFiles) {
            const raw = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!raw.includes('\r'), `${file}: no CR/CRLF line endings allowed (LF only)`);
            assert.ok(!raw.includes('\t'), `${file}: no tab characters allowed`);
            assert.ok(raw.endsWith('\n') && !raw.endsWith('\n\n'), `${file}: must end with exactly one trailing newline`);
            raw.split('\n').forEach((line, i) => {
                assert.strictEqual(line, line.trimEnd(), `${file}:${i + 1}: no trailing whitespace allowed`);
            });
        }
        const humans = fs.readFileSync(path.join(root, 'humans.txt'), 'utf8');
        const lastUpdate = humans.match(/^Last update: (\d{4}-\d{2}-\d{2})$/m);
        assert.ok(lastUpdate, 'humans.txt: must carry a "Last update: YYYY-MM-DD" line');
        const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
        const lastmods = [...sitemap.matchAll(/<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g)].map(m => m[1]).sort();
        assert.ok(lastmods.length > 0, 'sitemap.xml: must carry lastmod dates');
        assert.strictEqual(lastUpdate[1], lastmods[lastmods.length - 1], 'humans.txt: Last update must match the newest sitemap lastmod');
    });

    it('no page uses a base element, an http-equiv meta, document.write or eval', function() {
        // A <base> element would rewrite every relative href/src on
        // the page (all local links here are relative), an
        // http-equiv="refresh" meta would redirect visitors away,
        // and document.write / eval are unsafe dynamic-code sinks no
        // game needs — every game builds its board with DOM methods
        // and wires behaviour with addEventListener. None of these
        // was guarded before, so a template copied in from elsewhere
        // could introduce one silently. Pre-audit: all 53 pages
        // already comply (none of the four patterns appear anywhere).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/<base[\s>]/i.test(html), `${file}: no <base> element allowed (it would rewrite every relative link)`);
            assert.ok(!/http-equiv/i.test(html), `${file}: no http-equiv meta allowed (a refresh value would redirect the page)`);
            assert.ok(!/document\.write\s*\(/.test(html), `${file}: no document.write() allowed`);
            assert.ok(!/\beval\s*\(/.test(html), `${file}: no eval() allowed`);
        }
    });

    it('no page loads a subresource over http:// or a protocol-relative URL', function() {
        // The site is served over HTTPS from GitHub Pages, so any
        // href/src loaded over plain http:// would be blocked as
        // mixed content (and would downgrade the connection), and a
        // protocol-relative //host URL inherits whatever scheme the
        // page was reached over. Neither was guarded before. The
        // only http:// string allowed anywhere is the SVG namespace
        // identifier xmlns="http://www.w3.org/2000/svg" — a name,
        // never fetched. Pre-audit: all 53 pages already comply;
        // every real subresource is https:// or a relative path.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const withoutNamespaces = html.split('http://www.w3.org/2000/svg').join('');
            assert.ok(!withoutNamespaces.includes('http://'), `${file}: no http:// URL allowed outside the SVG xmlns namespace identifier`);
            assert.ok(!/(?:href|src|action|poster)\s*=\s*["']\/\//i.test(html), `${file}: no protocol-relative subresource URL allowed`);
            assert.ok(!/url\(\s*["']?\s*(?:http:|\/\/)/i.test(html), `${file}: no http:// or protocol-relative CSS url() allowed`);
        }
        const css = read('style.css');
        assert.ok(!css.includes('http://'), 'style.css: no http:// URL allowed');
        assert.ok(!/url\(\s*["']?\s*(?:http:|\/\/)/i.test(css), 'style.css: no http:// or protocol-relative CSS url() allowed');
    });

    it('no page uses storage, cookies, code-generation or HTML-injection sinks, or console output', function() {
        // Every game is a self-contained page with in-memory state:
        // no game needs Web Storage, cookies, window.open, dynamic
        // code generation (new Function, alongside the eval guard
        // above), or the HTML-injection sinks insertAdjacentHTML /
        // outerHTML assignment (boards are built with DOM methods;
        // the innerHTML uses that remain assign only the game's own
        // static markup). None of these was guarded before. Console
        // output is also banned: Decay shipped two debug console
        // calls (an AI log and an error) that this run removed —
        // they leaked internal state narration to every visitor's
        // devtools and no other page had any.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            // One deliberate exception (2026-12-24): the catalog's
            // upvotes on index.html persist one vote per game in
            // localStorage, so a visitor's picks survive a reload —
            // a preference, not game state. The exception is scoped
            // to that feature: on index.html every localStorage
            // line must be an upvote line, and no other page may
            // use localStorage at all.
            if (file === 'index.html') {
                const storageLines = html.split('\n').filter(line => /\blocalStorage\b/.test(line));
                assert.ok(storageLines.length > 0, 'index.html: the upvote localStorage lines are missing');
                for (const line of storageLines) {
                    assert.ok(/upvote/i.test(line), `index.html: localStorage is for upvotes only, found: ${line.trim()}`);
                }
            } else {
                assert.ok(!/\blocalStorage\b/.test(html), `${file}: no localStorage allowed (game state is in-memory only)`);
            }
            assert.ok(!/\bsessionStorage\b/.test(html), `${file}: no sessionStorage allowed (game state is in-memory only)`);
            assert.ok(!/document\.cookie\b/.test(html), `${file}: no document.cookie allowed`);
            assert.ok(!/document\.domain\b/.test(html), `${file}: no document.domain allowed`);
            assert.ok(!/window\.open\s*\(/.test(html), `${file}: no window.open() allowed`);
            assert.ok(!/new\s+Function\s*\(/.test(html), `${file}: no new Function() allowed`);
            assert.ok(!/insertAdjacentHTML\s*\(/.test(html), `${file}: no insertAdjacentHTML() allowed`);
            assert.ok(!/\.outerHTML\s*=/.test(html), `${file}: no outerHTML assignment allowed`);
            assert.ok(!/\bconsole\s*\./.test(html), `${file}: no console.* output allowed in shipped pages`);
        }
    });

    it('no page navigates programmatically, rewrites history, uses a string timer, or spawns a worker', function() {
        // Every page is a self-contained game reached by ordinary
        // links: no game needs to assign location, call
        // location.replace/assign, or rewrite the URL/history with
        // pushState/replaceState — navigation is the Return to Menu
        // and Play links, and the http-equiv guard already bans a
        // meta refresh. A setTimeout/setInterval call whose first
        // argument is a string is eval in disguise (the function
        // form is what every game uses), and no game needs a Web
        // Worker or importScripts. None of these was guarded
        // before. Pre-audit: all 53 pages already comply (the word
        // location does not appear in any page at all).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            // One deliberate exception (2026-12-21): the catalog on
            // index.html reads ?q=/&sort= and mirrors them back with
            // replaceState so a filtered list can be shared. It
            // still never navigates: no location assignment and no
            // assign/replace/reload, and no pushState anywhere.
            if (file === 'index.html') {
                assert.ok(!/\blocation\s*(?:\.[A-Za-z]+)?\s*=[^=]/.test(html), 'index.html: no location assignment allowed');
                assert.ok(!/\blocation\s*\.\s*(?:assign|replace|reload)\b/.test(html), 'index.html: no programmatic navigation allowed');
            } else {
                assert.ok(!/\blocation\b/.test(html), `${file}: no location reference allowed (navigation is by links only)`);
                assert.ok(!/\bhistory\s*\.\s*replaceState\b/.test(html), `${file}: no history.replaceState allowed`);
            }
            assert.ok(!/\bhistory\s*\.\s*pushState\b/.test(html), `${file}: no history.pushState allowed`);
            assert.ok(!/\bset(?:Timeout|Interval)\s*\(\s*['"]/.test(html), `${file}: no string-argument setTimeout/setInterval allowed (use the function form)`);
            assert.ok(!/\bnew\s+(?:Shared)?Worker\s*\(/.test(html), `${file}: no Worker allowed`);
            assert.ok(!/\bimportScripts\s*\(/.test(html), `${file}: no importScripts() allowed`);
        }
    });

    it('no page makes a runtime network request or opens a cross-context message channel', function() {
        // Every resource the site needs (Tailwind, Inter, and 3D
        // Pro's pinned Three.js modules) is loaded declaratively
        // from markup, and every game is fully local: no game
        // needs fetch, XMLHttpRequest, a WebSocket, an EventSource
        // (server-sent events), navigator.sendBeacon, window
        // postMessage, or a BroadcastChannel. None of these was
        // guarded before, so a copied-in snippet could silently
        // phone home or open a channel to another origin without
        // any existing guard noticing — the CDN allowlist guard
        // covers only markup-level loads, not script-level calls.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bfetch\s*\(/.test(html), `${file}: no fetch() allowed (resources load from markup only)`);
            assert.ok(!/\bXMLHttpRequest\b/.test(html), `${file}: no XMLHttpRequest allowed`);
            assert.ok(!/\bWebSocket\b/.test(html), `${file}: no WebSocket allowed`);
            assert.ok(!/\bEventSource\b/.test(html), `${file}: no EventSource allowed`);
            assert.ok(!/\bsendBeacon\b/.test(html), `${file}: no navigator.sendBeacon allowed`);
            assert.ok(!/\bpostMessage\s*\(/.test(html), `${file}: no postMessage() allowed`);
            assert.ok(!/\bBroadcastChannel\b/.test(html), `${file}: no BroadcastChannel allowed`);
        }
    });

    it('no page uses a permission-gated device API or loads code dynamically', function() {
        // Every game is a self-contained page of static markup and
        // inline logic: nothing needs the visitor's location,
        // camera/microphone, clipboard, or notifications, and no
        // page registers a service worker, compiles WebAssembly,
        // parses markup with DOMParser, embeds a srcdoc document,
        // or pulls in code at runtime with a dynamic import() —
        // 3D Pro's Three.js modules load through static import
        // statements, which the CDN allowlist guard covers. None of
        // these was guarded before, so a copied-in snippet could
        // silently prompt for a device permission or fetch code
        // outside the allowlist without any existing guard noticing.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bNotification\b/.test(html), `${file}: no Notification API allowed`);
            assert.ok(!/\bgeolocation\b/.test(html), `${file}: no geolocation allowed`);
            assert.ok(!/\bgetUserMedia\b/.test(html), `${file}: no getUserMedia allowed`);
            assert.ok(!/\bclipboard\b/.test(html), `${file}: no clipboard API allowed`);
            assert.ok(!/\bserviceWorker\b/.test(html), `${file}: no service worker registration allowed`);
            assert.ok(!/\bWebAssembly\b/.test(html), `${file}: no WebAssembly allowed`);
            assert.ok(!/\bDOMParser\b/.test(html), `${file}: no DOMParser allowed`);
            assert.ok(!/\bsrcdoc\b/.test(html), `${file}: no srcdoc allowed`);
            assert.ok(!/\bimport\s*\(/.test(html), `${file}: no dynamic import() allowed (static imports only)`);
        }
    });

    it('no page uses a hardware, payment, credential, sharing or persistent-database API', function() {
        // Every game is a self-contained page with in-memory state:
        // nothing needs to talk to Bluetooth/USB/serial/HID hardware,
        // take a payment, read a stored credential, open the native
        // share sheet or file pickers, vibrate the device, report
        // battery level, or persist anything in IndexedDB or the
        // Cache Storage API (the storage guard above covers Web
        // Storage and cookies; these two persistent stores were not
        // covered). Each of these would prompt the visitor or reach
        // outside the page, and none was guarded before, so a
        // copied-in snippet could add one silently. Pre-audit: all
        // 53 pages already comply (none of these APIs appear in any
        // page).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bindexedDB\b/.test(html), `${file}: no IndexedDB allowed (game state is in-memory only)`);
            assert.ok(!/\bcaches\s*\./.test(html), `${file}: no Cache Storage API allowed`);
            assert.ok(!/\bPaymentRequest\b/.test(html), `${file}: no PaymentRequest allowed`);
            assert.ok(!/\bnavigator\.credentials\b/.test(html), `${file}: no Credential Management API allowed`);
            assert.ok(!/\bnavigator\.bluetooth\b/.test(html), `${file}: no Web Bluetooth allowed`);
            assert.ok(!/\bnavigator\.usb\b/.test(html), `${file}: no WebUSB allowed`);
            assert.ok(!/\bnavigator\.serial\b/.test(html), `${file}: no Web Serial allowed`);
            assert.ok(!/\bnavigator\.hid\b/.test(html), `${file}: no WebHID allowed`);
            assert.ok(!/\bnavigator\.share\s*\(/.test(html), `${file}: no navigator.share() allowed`);
            assert.ok(!/\bnavigator\.vibrate\s*\(/.test(html), `${file}: no navigator.vibrate() allowed`);
            assert.ok(!/\bgetBattery\s*\(/.test(html), `${file}: no Battery Status API allowed`);
            assert.ok(!/\bshowOpenFilePicker\b/.test(html), `${file}: no File System Access open picker allowed`);
            assert.ok(!/\bshowSaveFilePicker\b/.test(html), `${file}: no File System Access save picker allowed`);
            assert.ok(!/\bshowDirectoryPicker\b/.test(html), `${file}: no File System Access directory picker allowed`);
        }
    });

    it('no page uses a sensor, media-capture, speech, fullscreen or wake-lock API', function() {
        // Every game is a self-contained page played with clicks,
        // taps and keys: nothing needs motion/orientation sensors,
        // a microphone/camera/screen recording, speech synthesis or
        // recognition, WebRTC, WebAudio, fullscreen or pointer-lock
        // immersion, picture-in-picture, or a screen wake lock. Each
        // of these would prompt the visitor, capture media, or take
        // over the display, and none was guarded before (the device
        // guard above covers notifications, geolocation, getUserMedia
        // and clipboard only), so a copied-in snippet could add one
        // silently. Pre-audit: all 53 pages already comply (none of
        // these APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bDeviceOrientationEvent\b/.test(html), `${file}: no Device Orientation API allowed`);
            assert.ok(!/\bDeviceMotionEvent\b/.test(html), `${file}: no Device Motion API allowed`);
            assert.ok(!/\bMediaRecorder\b/.test(html), `${file}: no MediaRecorder allowed`);
            assert.ok(!/\bgetDisplayMedia\b/.test(html), `${file}: no screen capture (getDisplayMedia) allowed`);
            assert.ok(!/\bspeechSynthesis\b/.test(html), `${file}: no Speech Synthesis API allowed`);
            assert.ok(!/\bSpeechRecognition\b/.test(html), `${file}: no Speech Recognition API allowed`);
            assert.ok(!/\bRTCPeerConnection\b/.test(html), `${file}: no WebRTC allowed`);
            assert.ok(!/\bAudioContext\b/.test(html), `${file}: no Web Audio API allowed`);
            assert.ok(!/\brequestFullscreen\b/.test(html), `${file}: no fullscreen request allowed`);
            assert.ok(!/\bexitFullscreen\b/.test(html), `${file}: no fullscreen exit allowed`);
            assert.ok(!/\brequestPointerLock\b/.test(html), `${file}: no Pointer Lock API allowed`);
            assert.ok(!/\bpictureInPicture\b/.test(html), `${file}: no Picture-in-Picture API allowed`);
            assert.ok(!/\bnavigator\.wakeLock\b/.test(html), `${file}: no Screen Wake Lock API allowed`);
            assert.ok(!/\bnavigator\.locks\b/.test(html), `${file}: no Web Locks API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bDeviceOrientationEvent\b|\bMediaRecorder\b|\bspeechSynthesis\b|\bRTCPeerConnection\b|\bAudioContext\b|\bwakeLock\b/.test(css), 'style.css: no sensor, media, speech, WebRTC, WebAudio or wake-lock API allowed');
    });

    it('no page uses an observer, idle-scheduling, gamepad, XR, GPU or ambient-detection API', function() {
        // Every game is a turn-based page played with clicks, taps
        // and keys, and renders synchronously on each move: nothing
        // needs to observe layout, DOM or performance changes, run
        // work in idle time, poll a gamepad, enter an XR session,
        // talk to the GPU directly, sample colours from the screen,
        // or detect whether the visitor is idle. Each of these would
        // add background work or a permission prompt a copied-in
        // snippet could introduce silently, and none was guarded
        // before (3D Pro's requestAnimationFrame render loop is its
        // own Three.js rendering, not one of these APIs, and stays
        // allowed). Pre-audit: all 53 pages already comply (none of
        // these APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bIntersectionObserver\b/.test(html), `${file}: no IntersectionObserver allowed`);
            assert.ok(!/\bResizeObserver\b/.test(html), `${file}: no ResizeObserver allowed`);
            assert.ok(!/\bMutationObserver\b/.test(html), `${file}: no MutationObserver allowed`);
            assert.ok(!/\bPerformanceObserver\b/.test(html), `${file}: no PerformanceObserver allowed`);
            assert.ok(!/\brequestIdleCallback\b/.test(html), `${file}: no requestIdleCallback allowed`);
            assert.ok(!/\bcancelIdleCallback\b/.test(html), `${file}: no cancelIdleCallback allowed`);
            assert.ok(!/\bpostTask\b/.test(html), `${file}: no scheduler postTask allowed`);
            assert.ok(!/\bgetGamepads\b/.test(html), `${file}: no Gamepad API allowed`);
            assert.ok(!/\bGamepadEvent\b/.test(html), `${file}: no Gamepad events allowed`);
            assert.ok(!/\bnavigator\.xr\b/.test(html), `${file}: no WebXR allowed`);
            assert.ok(!/\bWebXR\b/.test(html), `${file}: no WebXR API allowed`);
            assert.ok(!/\bnavigator\.gpu\b/.test(html), `${file}: no WebGPU allowed`);
            assert.ok(!/\bGPUAdapter\b/.test(html), `${file}: no WebGPU adapter allowed`);
            assert.ok(!/\bEyeDropper\b/.test(html), `${file}: no EyeDropper API allowed`);
            assert.ok(!/\bIdleDetector\b/.test(html), `${file}: no Idle Detection API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bIntersectionObserver\b|\bResizeObserver\b|\bMutationObserver\b|\bgetGamepads\b|\bEyeDropper\b|\bIdleDetector\b/.test(css), 'style.css: no observer, gamepad, eyedropper or idle-detection API allowed');
    });

    it('no page uses a web-animation, screen, crypto, blob/file or programmatic scroll/print API', function() {
        // Every game animates with CSS transitions and renders
        // synchronously on each move: nothing needs the Web
        // Animations API, JS media queries, screen/viewport
        // introspection, Web Crypto, Blob or File reading,
        // object URLs, programmatic scrolling, or printing.
        // Each would add behaviour a copied-in snippet could
        // introduce silently, and none was guarded before (CSS
        // @media print rules and 3D Pro's requestAnimationFrame
        // render loop are not these APIs and stay allowed).
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\.animate\s*\(/.test(html), `${file}: no Web Animations animate() allowed`);
            assert.ok(!/\bgetAnimations\b/.test(html), `${file}: no getAnimations allowed`);
            assert.ok(!/\bAnimationTimeline\b/.test(html), `${file}: no AnimationTimeline allowed`);
            assert.ok(!/\bmatchMedia\b/.test(html), `${file}: no matchMedia allowed`);
            assert.ok(!/\bscreen\./.test(html), `${file}: no Screen API allowed`);
            assert.ok(!/\bvisualViewport\b/.test(html), `${file}: no VisualViewport API allowed`);
            assert.ok(!/\bdevicePixelRatio\b/.test(html), `${file}: no devicePixelRatio allowed`);
            assert.ok(!/\bcrypto\./.test(html), `${file}: no Web Crypto API allowed`);
            assert.ok(!/\bFileReader\b/.test(html), `${file}: no FileReader allowed`);
            assert.ok(!/\bnew\s+Blob\b/.test(html), `${file}: no Blob construction allowed`);
            assert.ok(!/\bcreateObjectURL\b/.test(html), `${file}: no object URL creation allowed`);
            assert.ok(!/\brevokeObjectURL\b/.test(html), `${file}: no object URL revocation allowed`);
            // index.html alone parses its catalog ?q=/&sort= link.
            if (file !== 'index.html') assert.ok(!/\bURLSearchParams\b/.test(html), `${file}: no URLSearchParams allowed`);
            assert.ok(!/\.(?:scrollTo|scrollBy|scrollIntoView)\s*\(/.test(html), `${file}: no programmatic scrolling allowed`);
            assert.ok(!/\bwindow\.print\b/.test(html), `${file}: no window.print allowed`);
            assert.ok(!/(?<![\w.])print\s*\(/.test(html), `${file}: no print() call allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bmatchMedia\b|\bFileReader\b|\bcreateObjectURL\b|\bvisualViewport\b/.test(css), 'style.css: no media-query, file, object-URL or viewport API allowed');
    });

    it('no page fingerprints the visitor browser, device or arrival source', function() {
        // Every game plays identically for every visitor: nothing
        // needs to read the user-agent string or its Client Hints
        // successor, the platform, language list, CPU core count,
        // device memory, touch-point count, plugin/MIME lists,
        // cookie/online/webdriver flags, the Do Not Track signal,
        // the referring page, or the window name, and nothing may
        // read or mutate the visitor's text selection or switch the
        // document into design mode / run a legacy editing command.
        // Each of these is a fingerprinting or introspection surface
        // a copied-in snippet could use to profile visitors or
        // branch behaviour per browser, and none was guarded before
        // (the Screen API guard above covers screen.* only; the
        // language a page declares is its own static lang attribute,
        // not navigator.language). Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/navigator\.userAgent\b/.test(html), `${file}: no navigator.userAgent allowed`);
            assert.ok(!/\buserAgentData\b/.test(html), `${file}: no User-Agent Client Hints (userAgentData) allowed`);
            assert.ok(!/navigator\.platform\b/.test(html), `${file}: no navigator.platform allowed`);
            assert.ok(!/navigator\.languages?\b/.test(html), `${file}: no navigator.language/languages allowed`);
            assert.ok(!/\bhardwareConcurrency\b/.test(html), `${file}: no hardwareConcurrency allowed`);
            assert.ok(!/\bdeviceMemory\b/.test(html), `${file}: no navigator.deviceMemory allowed`);
            assert.ok(!/\bmaxTouchPoints\b/.test(html), `${file}: no maxTouchPoints allowed`);
            assert.ok(!/navigator\.plugins\b/.test(html), `${file}: no navigator.plugins allowed`);
            assert.ok(!/navigator\.mimeTypes\b/.test(html), `${file}: no navigator.mimeTypes allowed`);
            assert.ok(!/navigator\.cookieEnabled\b/.test(html), `${file}: no navigator.cookieEnabled allowed`);
            assert.ok(!/navigator\.onLine\b/.test(html), `${file}: no navigator.onLine allowed`);
            assert.ok(!/navigator\.webdriver\b/.test(html), `${file}: no navigator.webdriver allowed`);
            assert.ok(!/\bdoNotTrack\b/.test(html), `${file}: no Do Not Track introspection allowed`);
            assert.ok(!/document\.referrer\b/.test(html), `${file}: no document.referrer allowed`);
            assert.ok(!/window\.name\b/.test(html), `${file}: no window.name allowed`);
            assert.ok(!/\bgetSelection\s*\(/.test(html), `${file}: no Selection API allowed`);
            assert.ok(!/document\.execCommand\b/.test(html), `${file}: no document.execCommand allowed`);
            assert.ok(!/document\.designMode\b/.test(html), `${file}: no document.designMode allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\buserAgentData\b|\bhardwareConcurrency\b|\bdeviceMemory\b|\bmaxTouchPoints\b/.test(css), 'style.css: no browser or device fingerprinting API allowed');
    });

    it('no page uses a timing, window-geometry or visibility introspection API', function() {
        // Every game is turn-based and renders synchronously on
        // each move: nothing needs high-resolution timing
        // (performance.now / the Performance Timing and Navigation
        // Timing entries, or Date.now), the window's inner/outer
        // size or on-screen position, the current scroll offset,
        // or whether the tab is hidden/visible. Each of these is
        // an introspection surface a copied-in snippet could use
        // to profile the visitor's device, branch behaviour per
        // viewport, or build a timing side channel, and none was
        // guarded before (the Screen API guard above covers
        // screen.* only, and the programmatic-scroll guard covers
        // scrollTo/scrollBy/scrollIntoView, not reading the scroll
        // offset). 3D Pro's requestAnimationFrame render loop and
        // Decay/3D Pro's layout reads (offset*/client*/
        // getBoundingClientRect) are their own rendering, not
        // these APIs, and stay allowed. Pre-audit: all 53 pages
        // already comply (none of these APIs appear in any page
        // or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bperformance\s*\./.test(html), `${file}: no Performance API allowed`);
            assert.ok(!/\bPerformance(?:Timing|Navigation|NavigationTiming|ResourceTiming)\b/.test(html), `${file}: no Performance Timing API allowed`);
            assert.ok(!/\bDate\.now\s*\(/.test(html), `${file}: no Date.now() allowed`);
            assert.ok(!/\binnerWidth\b/.test(html), `${file}: no window.innerWidth allowed`);
            assert.ok(!/\binnerHeight\b/.test(html), `${file}: no window.innerHeight allowed`);
            assert.ok(!/\bouterWidth\b/.test(html), `${file}: no window.outerWidth allowed`);
            assert.ok(!/\bouterHeight\b/.test(html), `${file}: no window.outerHeight allowed`);
            assert.ok(!/\bscreenX\b/.test(html), `${file}: no window.screenX allowed`);
            assert.ok(!/\bscreenY\b/.test(html), `${file}: no window.screenY allowed`);
            assert.ok(!/\bscreenLeft\b/.test(html), `${file}: no window.screenLeft allowed`);
            assert.ok(!/\bscreenTop\b/.test(html), `${file}: no window.screenTop allowed`);
            assert.ok(!/\bscrollX\b/.test(html), `${file}: no window.scrollX allowed`);
            assert.ok(!/\bscrollY\b/.test(html), `${file}: no window.scrollY allowed`);
            assert.ok(!/\bpageXOffset\b/.test(html), `${file}: no window.pageXOffset allowed`);
            assert.ok(!/\bpageYOffset\b/.test(html), `${file}: no window.pageYOffset allowed`);
            assert.ok(!/\bvisibilityState\b/.test(html), `${file}: no document.visibilityState allowed`);
            assert.ok(!/document\.hidden\b/.test(html), `${file}: no document.hidden allowed`);
            assert.ok(!/\bvisibilitychange\b/.test(html), `${file}: no visibilitychange listener allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bperformance\b|\binnerWidth\b|\bvisibilityState\b/.test(css), 'style.css: no timing, window-geometry or visibility API allowed');
    });

    it('no page uses the HTML drag-and-drop API or a DataTransfer object', function() {
        // Every game is played by click, tap and keyboard
        // (Enter/Space on a focused cell): nothing needs HTML
        // drag-and-drop — no draggable element, no dragstart /
        // drag / dragenter / dragover / dragleave / drop /
        // dragend listener, and no DataTransfer object carrying
        // data into or out of the page. Drag-and-drop is also a
        // data-transfer surface: a copied-in snippet could use a
        // drop handler to ingest arbitrary dragged content, or a
        // dragstart handler to attach page data to anything the
        // visitor drags out, and none of it was guarded before
        // (the clipboard guard covers navigator.clipboard only,
        // and inline on* handler attributes are already banned
        // separately). Pre-audit: all 53 pages already comply
        // (no drag, drop or DataTransfer API appears in any page
        // or in style.css; Tailwind's backdrop classes are not
        // these APIs).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bDataTransfer\b/.test(html), `${file}: no DataTransfer allowed`);
            assert.ok(!/\bdataTransfer\b/.test(html), `${file}: no event.dataTransfer allowed`);
            assert.ok(!/\bdraggable\s*=/.test(html), `${file}: no draggable attribute allowed`);
            assert.ok(!/\bsetDragImage\b/.test(html), `${file}: no setDragImage allowed`);
            assert.ok(!/\bdropEffect\b/.test(html), `${file}: no dropEffect allowed`);
            assert.ok(!/\beffectAllowed\b/.test(html), `${file}: no effectAllowed allowed`);
            assert.ok(!/addEventListener\s*\(\s*['"](?:dragstart|drag|dragenter|dragover|dragleave|drop|dragend)['"]/.test(html), `${file}: no drag-and-drop event listener allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bDataTransfer\b|\bdataTransfer\b|\bdraggable\b/.test(css), 'style.css: no drag-and-drop API allowed');
    });

    it('no page uses a cross-window reference, window-management or document-stream API', function() {
        // Every page is a top-level, self-contained game reached
        // by ordinary links: nothing needs to reach another
        // window or frame (window.opener / top / parent / self /
        // frames, frameElement, defaultView), move, resize, stop
        // or blur its own window, query window.closed /
        // window.length / document.hasFocus, or reopen the
        // document stream (document.open / document.close, the
        // companions of the document.write already banned above).
        // Each of these is a window-manipulation surface a
        // copied-in snippet could use to escape the page's own
        // context or hijack its window, and none was guarded
        // before (window.open() is banned in the storage guard,
        // and the CDN allowlist bans embedded frames in markup,
        // but script-level cross-window access was not covered).
        // 3D Pro's window resize listener for its Three.js
        // renderer is its own rendering, not window management,
        // and stays allowed. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bopener\b/.test(html), `${file}: no window.opener allowed`);
            assert.ok(!/window\.top\b/.test(html), `${file}: no window.top allowed`);
            assert.ok(!/window\.parent\b/.test(html), `${file}: no window.parent allowed`);
            assert.ok(!/window\.self\b/.test(html), `${file}: no window.self allowed`);
            assert.ok(!/window\.frames\b/.test(html), `${file}: no window.frames allowed`);
            assert.ok(!/\bframeElement\b/.test(html), `${file}: no frameElement allowed`);
            assert.ok(!/\bdefaultView\b/.test(html), `${file}: no defaultView allowed`);
            assert.ok(!/\.\s*(?:moveTo|moveBy|resizeTo|resizeBy)\s*\(/.test(html), `${file}: no window move/resize allowed`);
            assert.ok(!/window\.stop\s*\(/.test(html), `${file}: no window.stop() allowed`);
            assert.ok(!/\.blur\s*\(/.test(html), `${file}: no blur() allowed`);
            assert.ok(!/window\.closed\b/.test(html), `${file}: no window.closed allowed`);
            assert.ok(!/window\.length\b/.test(html), `${file}: no window.length allowed`);
            assert.ok(!/document\.hasFocus\b/.test(html), `${file}: no document.hasFocus allowed`);
            assert.ok(!/document\.(?:open|close)\s*\(/.test(html), `${file}: no document.open()/close() allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bframeElement\b|\bdefaultView\b|\bopener\b/.test(css), 'style.css: no cross-window API allowed');
    });

    it('no page traps leaving or intercepts the clipboard or context menu', function() {
        // Every page is a casual browser game: nothing needs to
        // warn about or block leaving (beforeunload / unload
        // listeners), and nothing needs to intercept what the
        // visitor copies, cuts or pastes, or suppress the
        // context menu. Those are user-hostile patterns a
        // copied-in snippet could use to trap a visitor on the
        // page or read and rewrite clipboard content, and none
        // was guarded before (navigator.clipboard is banned in
        // the device-API guard, but the copy/cut/paste and
        // contextmenu events and the leave trap were not).
        // Pre-audit: all 53 pages already comply (none of these
        // listeners or properties appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bbeforeunload\b/.test(html), `${file}: no beforeunload trap allowed`);
            assert.ok(!/addEventListener\s*\(\s*['"]unload['"]/.test(html), `${file}: no unload listener allowed`);
            assert.ok(!/addEventListener\s*\(\s*['"]contextmenu['"]/.test(html), `${file}: no contextmenu interception allowed`);
            assert.ok(!/addEventListener\s*\(\s*['"](?:copy|cut|paste)['"]/.test(html), `${file}: no clipboard event interception allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bbeforeunload\b|\bcontextmenu\b/.test(css), 'style.css: no leave-trap or context-menu API allowed');
    });

    it('no page uses in-page find, Range creation or caret APIs', function() {
        // Every game is played on a fixed board of buttons: nothing
        // needs to search the page text (window.find), build or
        // mutate a DOM Range (document.createRange /
        // createTextRange, new Range, or the Selection range
        // methods addRange / removeAllRanges / setBaseAndExtent /
        // selectAllChildren and the anchor/focus node properties),
        // or locate the text caret under a point
        // (caretRangeFromPoint / caretPositionFromPoint). Those are
        // text-manipulation surfaces a copied-in snippet could use
        // to read, highlight or rewrite page content outside the
        // game, and none was guarded before (the fingerprinting
        // guard covers getSelection() and execCommand only, not
        // Range creation, find, or the caret APIs). Pre-audit: all
        // 53 pages already comply (none of these APIs appear in any
        // page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bwindow\s*\.\s*find\s*\(/.test(html), `${file}: no window.find allowed`);
            assert.ok(!/\bcreateRange\b/.test(html), `${file}: no document.createRange allowed`);
            assert.ok(!/\bcreateTextRange\b/.test(html), `${file}: no createTextRange allowed`);
            assert.ok(!/\bnew\s+Range\b/.test(html), `${file}: no Range construction allowed`);
            assert.ok(!/\baddRange\b/.test(html), `${file}: no Selection.addRange allowed`);
            assert.ok(!/\bremoveAllRanges\b/.test(html), `${file}: no Selection.removeAllRanges allowed`);
            assert.ok(!/\bsetBaseAndExtent\b/.test(html), `${file}: no Selection.setBaseAndExtent allowed`);
            assert.ok(!/\bselectAllChildren\b/.test(html), `${file}: no Selection.selectAllChildren allowed`);
            assert.ok(!/\banchorNode\b|\bfocusNode\b|\banchorOffset\b|\bfocusOffset\b/.test(html), `${file}: no Selection anchor/focus introspection allowed`);
            assert.ok(!/\bcaretRangeFromPoint\b/.test(html), `${file}: no caretRangeFromPoint allowed`);
            assert.ok(!/\bcaretPositionFromPoint\b/.test(html), `${file}: no caretPositionFromPoint allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bcreateRange\b|\bcaretRangeFromPoint\b|\bcaretPositionFromPoint\b/.test(css), 'style.css: no Range or caret API allowed');
    });

    it('native dialogs stay confined to the pages that use them as game input or announcements', function() {
        // Native dialogs block the whole page, so their use is
        // deliberately narrow and was unguarded before: prompt()
        // is game input only in Numerical (choose a number) and
        // Trivia (answer the question), alert() is used nowhere
        // (Hex, Quantum, Trio, Ultimate and Twin grew the shared
        // result modal on 2026-12-21 and dropped their win/tie
        // alerts, and Numerical folded its invalid-number warning
        // into the re-prompt text on 2026-12-22), and
        // confirm() is used nowhere. Every
        // other page announces results through its status line
        // and modal. A copied-in snippet adding a dialog anywhere
        // else would now fail here instead of shipping silently.
        // Pre-audit: all 53 pages already comply with exactly
        // these sets.
        const promptPages = new Set(['numerical-tic-tac-toe.html', 'tic-tac-trivia.html']);
        const alertPages = new Set();
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bconfirm\s*\(/.test(html), `${file}: no confirm() allowed anywhere`);
            assert.strictEqual(/\bprompt\s*\(/.test(html), promptPages.has(file), `${file}: prompt() is game input only in Numerical and Trivia`);
            assert.strictEqual(/\balert\s*\(/.test(html), alertPages.has(file), `${file}: no alert() allowed anywhere in the collection`);
        }
        const css = read('style.css');
        assert.ok(!/\bconfirm\s*\(|\bprompt\s*\(|\balert\s*\(/.test(css), 'style.css: no native dialog calls allowed');
    });

    it('no page uses shadow DOM, custom elements, template/slot, popover or view transitions', function() {
        // Every game renders with plain, inspectable DOM: boards
        // are ordinary elements the tests and assistive tech can
        // read directly. Nothing needs encapsulated shadow trees
        // (attachShadow / shadowRoot), a custom-element registry
        // (customElements), <template> / <slot> composition, the
        // Popover API (popover attribute, showPopover /
        // hidePopover / togglePopover) or View Transitions
        // (startViewTransition) — the result modal is a plain
        // labelled dialog div, guarded above. Those are component
        // surfaces a copied-in snippet could use to hide markup
        // and behaviour from the page's own tests and accessibility
        // tree, and none was guarded before. Pre-audit: all 53
        // pages already comply (none of these APIs or elements
        // appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\battachShadow\b/.test(html), `${file}: no attachShadow allowed`);
            assert.ok(!/\bshadowRoot\b/.test(html), `${file}: no shadowRoot allowed`);
            assert.ok(!/\bcustomElements\b/.test(html), `${file}: no customElements allowed`);
            assert.ok(!/<template[\s>]/i.test(html), `${file}: no <template> element allowed`);
            assert.ok(!/<slot[\s>]/i.test(html), `${file}: no <slot> element allowed`);
            assert.ok(!/\bpopover\b/.test(html), `${file}: no popover API allowed`);
            assert.ok(!/\b(?:showPopover|hidePopover|togglePopover)\b/.test(html), `${file}: no popover show/hide allowed`);
            assert.ok(!/\bstartViewTransition\b/.test(html), `${file}: no startViewTransition allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\battachShadow\b|\bcustomElements\b|\bstartViewTransition\b/.test(css), 'style.css: no shadow DOM, custom-element or view-transition API allowed');
    });

    it('no page traverses or introspects the browser history', function() {
        // Navigation between pages is plain links: the index cards
        // and each game's Return to Menu footer. The navigation
        // guard above already bans rewriting history entries
        // (pushState / replaceState), but nothing guarded moving
        // through the visitor's existing history — history.back(),
        // history.forward() and history.go() would yank the visitor
        // out of the game to wherever they came from, and
        // history.length / history.state / history.scrollRestoration
        // introspect or alter that shared browser state, which no
        // local game needs. Pre-audit: all 53 pages already comply
        // (no history reference of any kind appears in any page or
        // in style.css beyond the pushState/replaceState guard).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bhistory\s*\.\s*(?:back|forward|go)\s*\(/.test(html), `${file}: no history traversal allowed`);
            assert.ok(!/\bhistory\s*\.\s*(?:length|state|scrollRestoration)\b/.test(html), `${file}: no history introspection allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bhistory\s*\./.test(css), 'style.css: no history API allowed');
    });

    it('canvas and WebGL stay confined to Tic Tac Toe 3D Pro', function() {
        // Every variant except 3D Pro renders its board as plain
        // DOM cells — that is what the per-variant suites, the
        // keyboard-support guard and assistive tech all read.
        // Only 3D Pro needs a drawing surface: Three.js renders
        // the cube through a WebGLRenderer and paints its X/O
        // face textures on an offscreen 2d canvas. No other page
        // may use a <canvas> element, a 2d/webgl drawing context
        // (getContext), WebGLRenderer or CanvasTexture — a
        // copied-in canvas board elsewhere would be invisible to
        // the DOM tests and the accessibility tree. Pre-audit:
        // only tic-tac-3d-pro.html uses any of these.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const is3dPro = file === 'tic-tac-3d-pro.html';
            assert.strictEqual(/<canvas[\s>]/i.test(html), false, `${file}: no static <canvas> element allowed`);
            assert.strictEqual(/\bWebGLRenderer\b/.test(html), is3dPro, `${file}: WebGLRenderer only in 3D Pro`);
            assert.strictEqual(/\bCanvasTexture\b/.test(html), is3dPro, `${file}: CanvasTexture only in 3D Pro`);
            assert.strictEqual(/\bgetContext\s*\(/.test(html), is3dPro, `${file}: getContext only in 3D Pro`);
            assert.strictEqual(/createElement\s*\(\s*['"]canvas['"]/.test(html), is3dPro, `${file}: canvas creation only in 3D Pro`);
        }
        const css = read('style.css');
        assert.ok(!/<canvas\b|\bWebGLRenderer\b|\bgetContext\b/.test(css), 'style.css: no canvas or WebGL API allowed');
    });

    it('no page uses a MIDI, NFC, presentation, contacts or installed-app API', function() {
        // Every game is played with clicks, taps and keys on the
        // page itself: nothing needs a MIDI instrument, an NFC tag,
        // a second presentation screen, the visitor's address book,
        // or a check for related installed native apps, and nothing
        // registers as a launch-queue consumer or a window-controls
        // overlay client. Each of these reaches for hardware, other
        // apps or the visitor's contacts — a permission prompt or an
        // external surface a copied-in snippet could add silently —
        // and none was guarded before (the hardware guard above
        // covers Bluetooth/USB/serial/HID only). Pre-audit: all 53
        // pages already comply (none of these APIs appear in any
        // page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\brequestMIDIAccess\b/.test(html), `${file}: no Web MIDI access allowed`);
            assert.ok(!/\bNDEFReader\b/.test(html), `${file}: no Web NFC reader allowed`);
            assert.ok(!/\bPresentationRequest\b/.test(html), `${file}: no Presentation API allowed`);
            assert.ok(!/\bnavigator\.contacts\b/.test(html), `${file}: no Contacts Picker API allowed`);
            assert.ok(!/\bgetInstalledRelatedApps\b/.test(html), `${file}: no installed-related-apps check allowed`);
            assert.ok(!/\blaunchQueue\b/.test(html), `${file}: no Launch Handler API allowed`);
            assert.ok(!/\bwindowControlsOverlay\b/.test(html), `${file}: no Window Controls Overlay API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\brequestMIDIAccess\b|\bNDEFReader\b|\bPresentationRequest\b|\bgetInstalledRelatedApps\b|\blaunchQueue\b|\bwindowControlsOverlay\b/.test(css), 'style.css: no MIDI, NFC, presentation, installed-app, launch or window-overlay API allowed');
    });

    it('no page uses a media-session, badging, OTP, digital-goods, background-sync or WebCodecs API', function() {
        // Every game is a self-contained page played in the tab:
        // nothing drives the OS media controls, sets an app badge,
        // reads a one-time code, sells digital goods, syncs or
        // fetches in the background, or encodes/decodes media with
        // WebCodecs or compression streams. Each of these reaches
        // outside the page — a permission prompt, a store surface,
        // or work that keeps running after the tab closes — that a
        // copied-in snippet could add silently, and none was
        // guarded before. Pre-audit: all 53 pages already comply
        // (none of these APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bmediaSession\b/.test(html), `${file}: no Media Session API allowed`);
            assert.ok(!/\bMediaMetadata\b/.test(html), `${file}: no MediaMetadata allowed`);
            assert.ok(!/\bsetAppBadge\b/.test(html), `${file}: no app badging allowed`);
            assert.ok(!/\bclearAppBadge\b/.test(html), `${file}: no app badge clearing allowed`);
            assert.ok(!/\bOTPCredential\b/.test(html), `${file}: no WebOTP credential allowed`);
            assert.ok(!/\bgetDigitalGoodsService\b/.test(html), `${file}: no Digital Goods API allowed`);
            assert.ok(!/\bperiodicSync\b/.test(html), `${file}: no Periodic Background Sync allowed`);
            assert.ok(!/\bbackgroundFetch\b/.test(html), `${file}: no Background Fetch API allowed`);
            assert.ok(!/\bVideoEncoder\b|\bVideoDecoder\b|\bAudioEncoder\b|\bAudioDecoder\b/.test(html), `${file}: no WebCodecs encoder or decoder allowed`);
            assert.ok(!/\bCompressionStream\b|\bDecompressionStream\b/.test(html), `${file}: no compression streams allowed`);
            assert.ok(!/\bnavigator\.scheduling\b/.test(html), `${file}: no Scheduling API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bmediaSession\b|\bMediaMetadata\b|\bsetAppBadge\b|\bclearAppBadge\b|\bOTPCredential\b|\bgetDigitalGoodsService\b|\bperiodicSync\b|\bbackgroundFetch\b|\bVideoEncoder\b|\bCompressionStream\b/.test(css), 'style.css: no media-session, badging, OTP, digital-goods, background or WebCodecs API allowed');
    });

    it('no page uses a shape-detection, local-font, screen-details, compute-pressure, virtual-keyboard or ink API', function() {
        // Every game is a self-contained page of static markup and
        // inline logic: nothing scans barcodes, faces or text in an
        // image, enumerates the visitor's installed fonts, inspects
        // their multi-screen setup, observes CPU pressure, controls
        // the on-screen keyboard, or requests handwriting/ink input.
        // Each of these is permission-gated or fingerprints the
        // visitor's device and setup, and none was guarded before,
        // so a copied-in snippet could add one silently. Pre-audit:
        // all 53 pages already comply (none of these APIs appear in
        // any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bBarcodeDetector\b/.test(html), `${file}: no BarcodeDetector allowed`);
            assert.ok(!/\bFaceDetector\b/.test(html), `${file}: no FaceDetector allowed`);
            assert.ok(!/\bTextDetector\b/.test(html), `${file}: no TextDetector allowed`);
            assert.ok(!/\bqueryLocalFonts\b/.test(html), `${file}: no Local Font Access API allowed`);
            assert.ok(!/\bgetScreenDetails\b/.test(html), `${file}: no Window Management screen-details API allowed`);
            assert.ok(!/\bPressureObserver\b/.test(html), `${file}: no Compute Pressure API allowed`);
            assert.ok(!/\bvirtualKeyboard\b/.test(html), `${file}: no Virtual Keyboard API allowed`);
            assert.ok(!/\bnavigator\.ink\b/.test(html), `${file}: no Ink API allowed`);
            assert.ok(!/\bdocumentPictureInPicture\b/.test(html), `${file}: no Document Picture-in-Picture API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bBarcodeDetector\b|\bFaceDetector\b|\bTextDetector\b|\bqueryLocalFonts\b|\bgetScreenDetails\b|\bPressureObserver\b|\bvirtualKeyboard\b|\bdocumentPictureInPicture\b/.test(css), 'style.css: no shape-detection, local-font, screen-details, compute-pressure, virtual-keyboard or ink API allowed');
    });

    it('no page uses a privacy-sandbox, identity, storage-access or protected-audience API', function() {
        // Every game is a self-contained page played in the tab:
        // nothing federates identity, requests cross-site storage
        // access, reads browsing topics, writes shared storage,
        // joins an ad interest group, runs a protected-audience
        // auction, loads a fenced frame, or reports attribution.
        // Each of these exists to track or target the visitor
        // across sites, or to broker their identity — the opposite
        // of a local board game — and none was guarded before, so
        // a copied-in snippet could add one silently. Pre-audit:
        // all 53 pages already comply (none of these APIs appear
        // in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bFederatedCredential\b/.test(html), `${file}: no FedCM credential allowed`);
            assert.ok(!/\bIdentityProvider\b/.test(html), `${file}: no FedCM identity provider allowed`);
            assert.ok(!/\brequestStorageAccess\b/.test(html), `${file}: no Storage Access API allowed`);
            assert.ok(!/\bhasStorageAccess\b/.test(html), `${file}: no storage-access check allowed`);
            assert.ok(!/\bbrowsingTopics\b/.test(html), `${file}: no Topics API allowed`);
            assert.ok(!/\bsharedStorage\b/.test(html), `${file}: no Shared Storage API allowed`);
            assert.ok(!/\bjoinAdInterestGroup\b/.test(html), `${file}: no Protected Audience interest group allowed`);
            assert.ok(!/\brunAdAuction\b/.test(html), `${file}: no Protected Audience auction allowed`);
            assert.ok(!/\bFencedFrameConfig\b/.test(html), `${file}: no fenced frame config allowed`);
            assert.ok(!/<fencedframe\b/i.test(html), `${file}: no fenced frame element allowed`);
            assert.ok(!/\bprivateAggregation\b/.test(html), `${file}: no Private Aggregation API allowed`);
            assert.ok(!/\bnavigator\.storage\b/.test(html), `${file}: no StorageManager API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bFederatedCredential\b|\bIdentityProvider\b|\brequestStorageAccess\b|\bhasStorageAccess\b|\bbrowsingTopics\b|\bsharedStorage\b|\bjoinAdInterestGroup\b|\brunAdAuction\b|\bFencedFrameConfig\b|\bprivateAggregation\b/.test(css), 'style.css: no privacy-sandbox, identity, storage-access or protected-audience API allowed');
    });

    it('no page uses a generic-sensor API', function() {
        // Every game is played with clicks, taps and keys on a
        // stationary board: nothing reads the device's motion,
        // orientation, magnetic field, gravity or ambient light.
        // The Generic Sensor constructors are permission-gated and
        // can fingerprint or track the visitor's device and
        // surroundings, and none was guarded before (the earlier
        // sensor guard covers DeviceOrientation/DeviceMotion events
        // only, not these constructors), so a copied-in snippet
        // could add one silently. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bAccelerometer\b/.test(html), `${file}: no Accelerometer sensor allowed`);
            assert.ok(!/\bGyroscope\b/.test(html), `${file}: no Gyroscope sensor allowed`);
            assert.ok(!/\bMagnetometer\b/.test(html), `${file}: no Magnetometer sensor allowed`);
            assert.ok(!/\bLinearAccelerationSensor\b/.test(html), `${file}: no LinearAccelerationSensor allowed`);
            assert.ok(!/\bAbsoluteOrientationSensor\b/.test(html), `${file}: no AbsoluteOrientationSensor allowed`);
            assert.ok(!/\bRelativeOrientationSensor\b/.test(html), `${file}: no RelativeOrientationSensor allowed`);
            assert.ok(!/\bGravitySensor\b/.test(html), `${file}: no GravitySensor allowed`);
            assert.ok(!/\bAmbientLightSensor\b/.test(html), `${file}: no AmbientLightSensor allowed`);
            assert.ok(!/\bProximitySensor\b/.test(html), `${file}: no ProximitySensor allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bAccelerometer\b|\bGyroscope\b|\bMagnetometer\b|\bLinearAccelerationSensor\b|\bAbsoluteOrientationSensor\b|\bRelativeOrientationSensor\b|\bGravitySensor\b|\bAmbientLightSensor\b|\bProximitySensor\b/.test(css), 'style.css: no generic-sensor API allowed');
    });

    it('no page uses a WebAuthn, network-information, WebTransport or shared-memory API', function() {
        // Every game is a self-contained page played in the tab:
        // nothing authenticates the visitor with a passkey,
        // inspects their connection type or speed, opens a
        // WebTransport session, or shares memory across agents.
        // WebAuthn and network information can identify or
        // fingerprint the visitor, WebTransport opens a network
        // channel the runtime-network guard does not name, and
        // SharedArrayBuffer/Atomics require cross-origin isolation
        // a static board game never needs — and none was guarded
        // before, so a copied-in snippet could add one silently.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bPublicKeyCredential\b/.test(html), `${file}: no WebAuthn credential allowed`);
            assert.ok(!/\bAuthenticatorAttestationResponse\b/.test(html), `${file}: no WebAuthn attestation allowed`);
            assert.ok(!/\bAuthenticatorAssertionResponse\b/.test(html), `${file}: no WebAuthn assertion allowed`);
            assert.ok(!/\bnavigator\.connection\b/.test(html), `${file}: no Network Information API allowed`);
            assert.ok(!/\bNetworkInformation\b/.test(html), `${file}: no NetworkInformation interface allowed`);
            assert.ok(!/\bWebTransport\b/.test(html), `${file}: no WebTransport API allowed`);
            assert.ok(!/\bSharedArrayBuffer\b/.test(html), `${file}: no SharedArrayBuffer allowed`);
            assert.ok(!/\bAtomics\b/.test(html), `${file}: no Atomics API allowed`);
            assert.ok(!/\bcrossOriginIsolated\b/.test(html), `${file}: no cross-origin-isolation check allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bPublicKeyCredential\b|\bAuthenticatorAttestationResponse\b|\bAuthenticatorAssertionResponse\b|\bNetworkInformation\b|\bWebTransport\b|\bSharedArrayBuffer\b|\bAtomics\b|\bcrossOriginIsolated\b/.test(css), 'style.css: no WebAuthn, network-information, WebTransport or shared-memory API allowed');
    });

    it('no page uses a Houdini worklet or Encrypted Media API', function() {
        // Every game renders with plain DOM, CSS and the shared
        // stylesheet: nothing registers a custom paint, layout or
        // animation worklet, runs an audio worklet, or negotiates
        // DRM media keys. Houdini worklets load and execute code
        // through a channel the dynamic-code and worker guards do
        // not name, and Encrypted Media Extensions hand playback
        // to a closed DRM module a static board game never needs
        // — and neither was guarded before, so a copied-in snippet
        // could add one silently. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bpaintWorklet\b/.test(html), `${file}: no CSS Paint Worklet allowed`);
            assert.ok(!/\bPaintWorklet\b/.test(html), `${file}: no PaintWorklet interface allowed`);
            assert.ok(!/\bregisterPaint\b/.test(html), `${file}: no registerPaint allowed`);
            assert.ok(!/\bregisterLayout\b/.test(html), `${file}: no registerLayout allowed`);
            assert.ok(!/\bregisterAnimator\b/.test(html), `${file}: no registerAnimator allowed`);
            assert.ok(!/\bregisterProperty\b/.test(html), `${file}: no CSS registerProperty allowed`);
            assert.ok(!/\bAudioWorklet\b/.test(html), `${file}: no AudioWorklet allowed`);
            assert.ok(!/\bWorklet\b/.test(html), `${file}: no Worklet API allowed`);
            assert.ok(!/\brequestMediaKeySystemAccess\b/.test(html), `${file}: no Encrypted Media key-system access allowed`);
            assert.ok(!/\bMediaKeys\b/.test(html), `${file}: no MediaKeys allowed`);
            assert.ok(!/\bMediaKeySession\b/.test(html), `${file}: no MediaKeySession allowed`);
            assert.ok(!/\bMediaKeySystemAccess\b/.test(html), `${file}: no MediaKeySystemAccess allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bpaintWorklet\b|\bPaintWorklet\b|\bregisterPaint\b|\bregisterLayout\b|\bregisterAnimator\b|\bregisterProperty\b|\bAudioWorklet\b|\bWorklet\b|\brequestMediaKeySystemAccess\b|\bMediaKeys\b|\bMediaKeySession\b|\bMediaKeySystemAccess\b/.test(css), 'style.css: no Houdini worklet or Encrypted Media API allowed');
    });

    it('no page uses a WebRTC peer-connection API', function() {
        // Every game is a self-contained page played in the tab:
        // nothing opens a peer-to-peer connection, negotiates a
        // session description, exchanges ICE candidates, or opens
        // a data channel to another browser. WebRTC can reveal the
        // visitor's local network addresses through ICE gathering
        // and opens a network channel the runtime-network guard
        // does not name — and it was not guarded before, so a
        // copied-in snippet could add one silently. Pre-audit: all
        // 53 pages already comply (none of these APIs appear in
        // any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bRTCPeerConnection\b/.test(html), `${file}: no RTCPeerConnection allowed`);
            assert.ok(!/\bwebkitRTCPeerConnection\b/.test(html), `${file}: no webkitRTCPeerConnection allowed`);
            assert.ok(!/\bmozRTCPeerConnection\b/.test(html), `${file}: no mozRTCPeerConnection allowed`);
            assert.ok(!/\bRTCDataChannel\b/.test(html), `${file}: no RTCDataChannel allowed`);
            assert.ok(!/\bRTCSessionDescription\b/.test(html), `${file}: no RTCSessionDescription allowed`);
            assert.ok(!/\bRTCIceCandidate\b/.test(html), `${file}: no RTCIceCandidate allowed`);
            assert.ok(!/\bcreateDataChannel\b/.test(html), `${file}: no createDataChannel allowed`);
            assert.ok(!/\bcreateOffer\b/.test(html), `${file}: no createOffer allowed`);
            assert.ok(!/\bcreateAnswer\b/.test(html), `${file}: no createAnswer allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bRTCPeerConnection\b|\bwebkitRTCPeerConnection\b|\bmozRTCPeerConnection\b|\bRTCDataChannel\b|\bRTCSessionDescription\b|\bRTCIceCandidate\b|\bcreateDataChannel\b|\bcreateOffer\b|\bcreateAnswer\b/.test(css), 'style.css: no WebRTC peer-connection API allowed');
    });

    it('no page uses a Trusted Types or Sanitizer API', function() {
        // Every game builds its board from static markup and sets
        // only textContent on its cells: nothing needs to create a
        // Trusted Types policy, mint TrustedHTML / TrustedScript /
        // TrustedScriptURL values, or run markup through the
        // Sanitizer API (Sanitizer, setHTML / setHTMLUnsafe,
        // getHTML). Those APIs exist to bless or scrub HTML
        // strings before they reach a sink — the HTML-injection
        // guard already bans the sinks themselves, but it does not
        // name the blessing/scrubbing layer, so a copied-in
        // snippet could add a permissive policy that silently
        // re-opens those sinks. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\btrustedTypes\b/.test(html), `${file}: no Trusted Types (trustedTypes) allowed`);
            assert.ok(!/\bTrustedHTML\b/.test(html), `${file}: no TrustedHTML allowed`);
            assert.ok(!/\bTrustedScriptURL\b/.test(html), `${file}: no TrustedScriptURL allowed`);
            assert.ok(!/\bTrustedScript\b/.test(html), `${file}: no TrustedScript allowed`);
            assert.ok(!/\bSanitizer\b/.test(html), `${file}: no Sanitizer API allowed`);
            assert.ok(!/\bsetHTMLUnsafe\b/.test(html), `${file}: no setHTMLUnsafe allowed`);
            assert.ok(!/\bsetHTML\b/.test(html), `${file}: no setHTML allowed`);
            assert.ok(!/\bgetHTML\b/.test(html), `${file}: no getHTML allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\btrustedTypes\b|\bTrustedHTML\b|\bTrustedScriptURL\b|\bTrustedScript\b|\bSanitizer\b|\bsetHTMLUnsafe\b|\bsetHTML\b|\bgetHTML\b/.test(css), 'style.css: no Trusted Types or Sanitizer API allowed');
    });

    it('no page uses an Origin Private File System or File System handle API', function() {
        // Every game keeps its state in memory only: nothing needs
        // persistent file storage. The storage guard bans Web
        // Storage and cookies, the hardware guard bans the File
        // System Access pickers (showOpenFilePicker and friends),
        // and the privacy-sandbox guard bans navigator.storage
        // itself — but none of them names the Origin Private File
        // System (OPFS) or the File System handle layer underneath
        // those pickers (FileSystemHandle and its file/directory/
        // writable-stream subclasses, getDirectory, getFileHandle,
        // getDirectoryHandle, createWritable,
        // createSyncAccessHandle). A copied-in snippet could open
        // an OPFS root and persist files across visits without any
        // existing guard noticing. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bFileSystemWritableFileStream\b/.test(html), `${file}: no FileSystemWritableFileStream allowed`);
            assert.ok(!/\bFileSystemDirectoryHandle\b/.test(html), `${file}: no FileSystemDirectoryHandle allowed`);
            assert.ok(!/\bFileSystemFileHandle\b/.test(html), `${file}: no FileSystemFileHandle allowed`);
            assert.ok(!/\bFileSystemHandle\b/.test(html), `${file}: no FileSystemHandle allowed`);
            assert.ok(!/\bcreateSyncAccessHandle\b/.test(html), `${file}: no createSyncAccessHandle allowed`);
            assert.ok(!/\bcreateWritable\b/.test(html), `${file}: no createWritable allowed`);
            assert.ok(!/\bgetDirectoryHandle\b/.test(html), `${file}: no getDirectoryHandle allowed`);
            assert.ok(!/\bgetFileHandle\b/.test(html), `${file}: no getFileHandle allowed`);
            assert.ok(!/\bgetDirectory\b/.test(html), `${file}: no OPFS getDirectory allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bFileSystemWritableFileStream\b|\bFileSystemDirectoryHandle\b|\bFileSystemFileHandle\b|\bFileSystemHandle\b|\bcreateSyncAccessHandle\b|\bcreateWritable\b|\bgetDirectoryHandle\b|\bgetFileHandle\b|\bgetDirectory\b/.test(css), 'style.css: no Origin Private File System or File System handle API allowed');
    });

    it('no page uses a built-in AI API', function() {
        // Every game is deterministic vanilla JS: nothing needs
        // on-device model inference. No earlier guard names the
        // built-in AI surface (the Prompt API's LanguageModel, the
        // Translator, LanguageDetector, Summarizer, Writer,
        // Rewriter and Proofreader globals, or the window.ai /
        // navigator.ai / self.ai entry points that first exposed
        // them). A copied-in snippet could call a local model,
        // download model weights in the background, or send board
        // text to a translation/summarisation model without any
        // existing guard noticing. Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bLanguageModel\b/.test(html), `${file}: no LanguageModel (Prompt API) allowed`);
            assert.ok(!/\bLanguageDetector\b/.test(html), `${file}: no LanguageDetector allowed`);
            assert.ok(!/\bTranslator\b/.test(html), `${file}: no Translator allowed`);
            assert.ok(!/\bSummarizer\b/.test(html), `${file}: no Summarizer allowed`);
            assert.ok(!/\bRewriter\b/.test(html), `${file}: no Rewriter allowed`);
            assert.ok(!/\bProofreader\b/.test(html), `${file}: no Proofreader allowed`);
            assert.ok(!/\bWriter\b/.test(html), `${file}: no Writer allowed`);
            assert.ok(!/window\.ai\b/.test(html), `${file}: no window.ai allowed`);
            assert.ok(!/navigator\.ai\b/.test(html), `${file}: no navigator.ai allowed`);
            assert.ok(!/self\.ai\b/.test(html), `${file}: no self.ai allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bLanguageModel\b|\bLanguageDetector\b|\bTranslator\b|\bSummarizer\b|\bRewriter\b|\bProofreader\b|\bWriter\b|window\.ai\b|navigator\.ai\b|self\.ai\b/.test(css), 'style.css: no built-in AI API allowed');
    });

    it('no page uses a Web Locks or Push API', function() {
        // Every game is a single self-contained page played in one
        // tab: nothing coordinates work across tabs with Web Locks
        // (navigator.locks / LockManager), and nothing subscribes
        // the visitor to push messages (PushManager /
        // PushSubscription via a registration's pushManager) or
        // registers content for offline indexing (ContentIndex).
        // A copied-in snippet could hold a lock to block other
        // tabs, or — paired with a service worker — keep reaching
        // the visitor after the tab closes, and no earlier guard
        // names this surface (service-worker registration and
        // background sync/fetch properties are guarded separately).
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/navigator\.locks\b/.test(html), `${file}: no Web Locks (navigator.locks) allowed`);
            assert.ok(!/\bLockManager\b/.test(html), `${file}: no LockManager allowed`);
            assert.ok(!/\bPushManager\b/.test(html), `${file}: no PushManager allowed`);
            assert.ok(!/\bPushSubscription\b/.test(html), `${file}: no PushSubscription allowed`);
            assert.ok(!/\bpushManager\b/.test(html), `${file}: no pushManager allowed`);
            assert.ok(!/\bContentIndex\b/.test(html), `${file}: no Content Index API allowed`);
        }
        const css = read('style.css');
        assert.ok(!/navigator\.locks\b|\bLockManager\b|\bPushManager\b|\bPushSubscription\b|\bpushManager\b|\bContentIndex\b/.test(css), 'style.css: no Web Locks or Push API allowed');
    });

    it('no page has duplicate ids, unsafe blank-target links, or insecure resource loads', function() {
        // Three real markup regressions no earlier guard covers:
        // (1) a duplicated id breaks getElementById lookups, the
        // skip-link target and every aria-labelledby reference on
        // that page; (2) a target="_blank" link without
        // rel="noopener" lets the opened page script-control this
        // one (reverse tabnabbing) — the only such links today are
        // the footer links on index.html and 404.html, both already
        // carrying rel="noopener noreferrer"; (3) an http:// URL in
        // a src/href attribute would be mixed content on the HTTPS
        // site (the http:// strings in xmlns/schema.org namespace
        // identifiers are not fetched and are not matched here).
        // Pre-audit: all 53 pages already comply.
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
            const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
            assert.deepStrictEqual(dupes, [], `${file}: duplicate id attributes: ${dupes.join(', ')}`);
            for (const m of html.matchAll(/<a[^>]*target="_blank"[^>]*>/g)) {
                assert.ok(/rel="[^"]*\bnoopener\b/.test(m[0]), `${file}: target="_blank" link without rel="noopener": ${m[0].slice(0, 80)}`);
            }
            assert.ok(!/\b(?:src|href)="http:\/\//.test(html), `${file}: no http:// URL in a src/href attribute allowed`);
        }
    });

    it('no page uses a scroll-timeline, CSS Typed OM or Font Loading API', function() {
        // Every game animates with plain CSS classes and loads
        // Inter declaratively from its stylesheet link: nothing
        // drives animation from scroll position (ScrollTimeline /
        // ViewTimeline), manipulates styles as typed values
        // (CSS Typed OM: attributeStyleMap, computedStyleMap,
        // CSSStyleValue, CSSUnitValue), or loads fonts from script
        // (Font Loading API: FontFace, FontFaceSet, document.fonts).
        // A copied-in snippet could tie board motion to scrolling,
        // rewrite styles invisibly to markup review, or fetch font
        // files from script, and no earlier guard names this
        // surface (the web-animation guard covers animate() and
        // timelines, the resource-loading guard covers only the
        // declarative Inter link). Pre-audit: all 53 pages already
        // comply (none of these APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bScrollTimeline\b/.test(html), `${file}: no ScrollTimeline allowed`);
            assert.ok(!/\bViewTimeline\b/.test(html), `${file}: no ViewTimeline allowed`);
            assert.ok(!/\battributeStyleMap\b/.test(html), `${file}: no Typed OM attributeStyleMap allowed`);
            assert.ok(!/\bcomputedStyleMap\b/.test(html), `${file}: no Typed OM computedStyleMap allowed`);
            assert.ok(!/\bCSSStyleValue\b/.test(html), `${file}: no CSSStyleValue allowed`);
            assert.ok(!/\bCSSUnitValue\b/.test(html), `${file}: no CSSUnitValue allowed`);
            assert.ok(!/\bFontFace\b/.test(html), `${file}: no FontFace allowed`);
            assert.ok(!/\bFontFaceSet\b/.test(html), `${file}: no FontFaceSet allowed`);
            assert.ok(!/document\.fonts\b/.test(html), `${file}: no document.fonts allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bScrollTimeline\b|\bViewTimeline\b|\battributeStyleMap\b|\bcomputedStyleMap\b|\bCSSStyleValue\b|\bCSSUnitValue\b|\bFontFace\b|\bFontFaceSet\b|document\.fonts\b/.test(css), 'style.css: no scroll-timeline, Typed OM or Font Loading API allowed');
    });

    it('no page registers a service worker, uses the Cache API, or opens a message channel', function() {
        // Every game is a self-contained page served fresh from
        // GitHub Pages: nothing registers a service worker
        // (navigator.serviceWorker), stores responses in the
        // Cache API (CacheStorage, caches.open, Cache), or opens
        // a MessageChannel/MessagePort pair. A service worker or
        // cache could keep serving a stale or tampered copy of a
        // game after the site itself was fixed, and a message
        // channel is a cross-context pipe no local game needs —
        // the worker guard bans new Worker() and the network
        // guard bans postMessage/BroadcastChannel, but neither
        // names this registration/cache/channel surface.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bserviceWorker\b/.test(html), `${file}: no serviceWorker allowed`);
            assert.ok(!/\bServiceWorker\b/.test(html), `${file}: no ServiceWorker allowed`);
            assert.ok(!/\bCacheStorage\b/.test(html), `${file}: no CacheStorage allowed`);
            assert.ok(!/\bcaches\s*\./.test(html), `${file}: no caches.* Cache API allowed`);
            assert.ok(!/\bMessageChannel\b/.test(html), `${file}: no MessageChannel allowed`);
            assert.ok(!/\bMessagePort\b/.test(html), `${file}: no MessagePort allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bserviceWorker\b|\bServiceWorker\b|\bCacheStorage\b|\bcaches\s*\.|\bMessageChannel\b|\bMessagePort\b/.test(css), 'style.css: no service worker, Cache API or message channel allowed');
    });

    it('no page uses a keyboard-lock, screen-orientation or device-posture API', function() {
        // Every game is played with ordinary keyboard focus and
        // the visitor's own display setup: nothing captures the
        // keyboard (navigator.keyboard, KeyboardLock), locks or
        // reads the screen orientation (screen.orientation,
        // ScreenOrientation), or probes foldable/posture state
        // (navigator.devicePosture, DevicePosture,
        // getWindowSegments). Keyboard lock would trap the
        // visitor's keys, orientation locking fights the device,
        // and posture/segment probing is device fingerprinting —
        // no earlier guard names this surface (the sensor guard
        // bans DeviceOrientation events, not the orientation
        // lock/read API itself).
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/navigator\s*\.\s*keyboard\b/.test(html), `${file}: no navigator.keyboard allowed`);
            assert.ok(!/\bKeyboardLock\b/.test(html), `${file}: no KeyboardLock allowed`);
            assert.ok(!/screen\s*\.\s*orientation\b/.test(html), `${file}: no screen.orientation allowed`);
            assert.ok(!/\bScreenOrientation\b/.test(html), `${file}: no ScreenOrientation allowed`);
            assert.ok(!/\bdevicePosture\b/.test(html), `${file}: no devicePosture allowed`);
            assert.ok(!/\bDevicePosture\b/.test(html), `${file}: no DevicePosture allowed`);
            assert.ok(!/\bgetWindowSegments\b/.test(html), `${file}: no getWindowSegments allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bKeyboardLock\b|\bScreenOrientation\b|\bDevicePosture\b|\bgetWindowSegments\b/.test(css), 'style.css: no keyboard-lock, screen-orientation or device-posture API allowed');
    });

    it('no page uses an offscreen-canvas, image-capture, protocol-handler or legacy WebVR API', function() {
        // Every board stays plain DOM (3D Pro's Three.js canvas
        // is the sole exception, guarded separately): nothing
        // renders offscreen (OffscreenCanvas), captures stills
        // from a media stream or rasterises bitmaps off-DOM
        // (ImageCapture, createImageBitmap, ImageBitmap),
        // registers itself as a protocol handler
        // (navigator.registerProtocolHandler), or uses the
        // legacy WebVR display API (navigator.getVRDisplays,
        // VRDisplay) — the XR guard bans navigator.xr, not
        // this older surface, and the canvas guard bans
        // getContext/createElement('canvas'), not OffscreenCanvas.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bOffscreenCanvas\b/.test(html), `${file}: no OffscreenCanvas allowed`);
            assert.ok(!/\bImageCapture\b/.test(html), `${file}: no ImageCapture allowed`);
            assert.ok(!/\bcreateImageBitmap\b/.test(html), `${file}: no createImageBitmap allowed`);
            assert.ok(!/\bImageBitmap\b/.test(html), `${file}: no ImageBitmap allowed`);
            assert.ok(!/\bregisterProtocolHandler\b/.test(html), `${file}: no registerProtocolHandler allowed`);
            assert.ok(!/\bgetVRDisplays\b/.test(html), `${file}: no getVRDisplays allowed`);
            assert.ok(!/\bVRDisplay\b/.test(html), `${file}: no VRDisplay allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bOffscreenCanvas\b|\bImageCapture\b|\bcreateImageBitmap\b|\bImageBitmap\b|\bregisterProtocolHandler\b|\bgetVRDisplays\b|\bVRDisplay\b/.test(css), 'style.css: no offscreen-canvas, image-capture, protocol-handler or legacy WebVR API allowed');
    });
    it('no page enumerates media devices or uses a legacy getUserMedia variant', function() {
        // Every game is played with pointer, keyboard and the
        // visitor's own display: nothing enumerates cameras,
        // microphones or speakers (navigator.mediaDevices,
        // MediaDevices, enumerateDevices, MediaDeviceInfo,
        // the devicechange / ondevicechange device watcher),
        // and nothing reaches a camera or microphone through a
        // legacy prefixed getUserMedia variant
        // (webkitGetUserMedia, mozGetUserMedia). Device
        // enumeration can fingerprint a visitor's hardware
        // without ever showing a permission prompt, and the
        // earlier device-API guard bans the modern
        // getUserMedia name only, not this enumeration surface
        // or its legacy spellings.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bmediaDevices\b/.test(html), `${file}: no mediaDevices allowed`);
            assert.ok(!/\bMediaDevices\b/.test(html), `${file}: no MediaDevices allowed`);
            assert.ok(!/\benumerateDevices\b/.test(html), `${file}: no enumerateDevices allowed`);
            assert.ok(!/\bMediaDeviceInfo\b/.test(html), `${file}: no MediaDeviceInfo allowed`);
            assert.ok(!/\bdevicechange\b/.test(html), `${file}: no devicechange allowed`);
            assert.ok(!/\bondevicechange\b/.test(html), `${file}: no ondevicechange allowed`);
            assert.ok(!/\bwebkitGetUserMedia\b/.test(html), `${file}: no webkitGetUserMedia allowed`);
            assert.ok(!/\bmozGetUserMedia\b/.test(html), `${file}: no mozGetUserMedia allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bmediaDevices\b|\bMediaDevices\b|\benumerateDevices\b|\bMediaDeviceInfo\b|\bdevicechange\b|\bondevicechange\b|\bwebkitGetUserMedia\b|\bmozGetUserMedia\b/.test(css), 'style.css: no media-device enumeration or legacy getUserMedia API allowed');
    });
    it('no page uses a legacy WebSQL or vendor-prefixed filesystem storage API', function() {
        // Every game keeps its board in plain in-memory
        // JavaScript: nothing opens a deprecated WebSQL
        // database (openDatabase), requests a sandboxed
        // filesystem through the legacy or vendor-prefixed
        // entry points (requestFileSystem,
        // webkitRequestFileSystem, resolveLocalFileSystemURL,
        // webkitResolveLocalFileSystemURL, webkitStorageInfo),
        // or asks for legacy persistent/temporary storage
        // quotas (webkitPersistentStorage,
        // webkitTemporaryStorage). These surfaces predate the
        // modern storage guards above, are removed or
        // non-standard in current browsers, and would give a
        // page durable on-device storage the storage guard
        // (localStorage/sessionStorage/cookies) does not name.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bopenDatabase\b/.test(html), `${file}: no openDatabase allowed`);
            assert.ok(!/\brequestFileSystem\b/.test(html), `${file}: no requestFileSystem allowed`);
            assert.ok(!/\bwebkitRequestFileSystem\b/.test(html), `${file}: no webkitRequestFileSystem allowed`);
            assert.ok(!/\bresolveLocalFileSystemURL\b/.test(html), `${file}: no resolveLocalFileSystemURL allowed`);
            assert.ok(!/\bwebkitResolveLocalFileSystemURL\b/.test(html), `${file}: no webkitResolveLocalFileSystemURL allowed`);
            assert.ok(!/\bwebkitStorageInfo\b/.test(html), `${file}: no webkitStorageInfo allowed`);
            assert.ok(!/\bwebkitPersistentStorage\b/.test(html), `${file}: no webkitPersistentStorage allowed`);
            assert.ok(!/\bwebkitTemporaryStorage\b/.test(html), `${file}: no webkitTemporaryStorage allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bopenDatabase\b|\brequestFileSystem\b|\bwebkitRequestFileSystem\b|\bresolveLocalFileSystemURL\b|\bwebkitResolveLocalFileSystemURL\b|\bwebkitStorageInfo\b|\bwebkitPersistentStorage\b|\bwebkitTemporaryStorage\b/.test(css), 'style.css: no legacy WebSQL or vendor-prefixed filesystem storage API allowed');
    });
    it('no page uses a periodic background sync or background fetch API', function() {
        // Every game runs only while its page is open: nothing
        // registers periodic background work
        // (PeriodicSyncManager, PeriodicSyncEvent,
        // registration.periodicSync) that would wake the site
        // after the visitor leaves, and nothing starts a
        // long-running background download or upload
        // (BackgroundFetchManager, BackgroundFetchRegistration,
        // BackgroundFetchRecord, BackgroundFetchEvent,
        // registration.backgroundFetch) that continues outside
        // the page. These are service-worker companion surfaces:
        // the service-worker guard above bans registration
        // itself, but neither of these manager/event families
        // was named, so a copied-in snippet registering them
        // would have passed silently.
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bPeriodicSyncManager\b/.test(html), `${file}: no PeriodicSyncManager allowed`);
            assert.ok(!/\bPeriodicSyncEvent\b/.test(html), `${file}: no PeriodicSyncEvent allowed`);
            assert.ok(!/\bperiodicSync\b/.test(html), `${file}: no periodicSync allowed`);
            assert.ok(!/\bBackgroundFetchManager\b/.test(html), `${file}: no BackgroundFetchManager allowed`);
            assert.ok(!/\bBackgroundFetchRegistration\b/.test(html), `${file}: no BackgroundFetchRegistration allowed`);
            assert.ok(!/\bBackgroundFetchRecord\b/.test(html), `${file}: no BackgroundFetchRecord allowed`);
            assert.ok(!/\bBackgroundFetchEvent\b/.test(html), `${file}: no BackgroundFetchEvent allowed`);
            assert.ok(!/\bbackgroundFetch\b/.test(html), `${file}: no backgroundFetch allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bPeriodicSyncManager\b|\bPeriodicSyncEvent\b|\bperiodicSync\b|\bBackgroundFetchManager\b|\bBackgroundFetchRegistration\b|\bBackgroundFetchRecord\b|\bBackgroundFetchEvent\b|\bbackgroundFetch\b/.test(css), 'style.css: no periodic background sync or background fetch API allowed');
    });
    it('no page uses the Permissions API or one-off Background Sync', function() {
        // Every game runs locally with pointer and keyboard
        // input only: nothing probes or requests browser
        // permissions (navigator.permissions, Permissions,
        // PermissionStatus) for capabilities it never uses, and
        // nothing registers one-off background sync
        // (SyncManager, SyncEvent) that would wake the site
        // after the visitor leaves. Permission probing can
        // fingerprint which powerful features a browser would
        // grant without showing a prompt, and one-off sync is
        // the service-worker companion the periodic-sync guard
        // above does not name (it covers only the Periodic*
        // family, not plain SyncManager/SyncEvent).
        // Pre-audit: all 53 pages already comply (none of these
        // APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/navigator\s*\.\s*permissions\b/.test(html), `${file}: no navigator.permissions allowed`);
            assert.ok(!/\bPermissions\b/.test(html), `${file}: no Permissions allowed`);
            assert.ok(!/\bPermissionStatus\b/.test(html), `${file}: no PermissionStatus allowed`);
            assert.ok(!/\bSyncManager\b/.test(html), `${file}: no SyncManager allowed`);
            assert.ok(!/\bSyncEvent\b/.test(html), `${file}: no SyncEvent allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bPermissions\b|\bPermissionStatus\b|\bSyncManager\b|\bSyncEvent\b/.test(css), 'style.css: no Permissions API or one-off Background Sync API allowed');
    });

    it('no page uses speculation rules, prefetch, prerender or preload hints', function() {
        // Every game loads only what its own page declares:
        // nothing speculatively prefetches or prerenders
        // another page (a <script type="speculationrules">
        // block, a <link rel="prefetch"> or
        // <link rel="prerender"> hint, or the
        // document.prerendering / SpeculationRules surfaces),
        // and nothing preloads or modulepreloads resources
        // (<link rel="preload">, <link rel="modulepreload">).
        // Speculative loading would fetch pages the visitor
        // never asked for, and a prerender can execute a
        // target page's scripts before navigation; the
        // resource-loading guard above checks only the
        // Tailwind/Inter loads themselves, not these hint
        // types, and the dns-prefetch/preconnect hints the
        // site does use only warm connections, never fetch
        // content.
        // Pre-audit: all 53 pages already comply (none of
        // these hints or APIs appear in any page or in
        // style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/speculationrules/i.test(html), `${file}: no speculationrules allowed`);
            assert.ok(!/\bSpeculationRules\b/.test(html), `${file}: no SpeculationRules allowed`);
            assert.ok(!/\bprerendering\b/.test(html), `${file}: no document.prerendering allowed`);
            assert.ok(!/rel="prefetch"/.test(html), `${file}: no link rel=prefetch allowed`);
            assert.ok(!/rel="prerender"/.test(html), `${file}: no link rel=prerender allowed`);
            assert.ok(!/rel="preload"/.test(html), `${file}: no link rel=preload allowed`);
            assert.ok(!/rel="modulepreload"/.test(html), `${file}: no link rel=modulepreload allowed`);
        }
        const css = read('style.css');
        assert.ok(!/speculationrules|\bSpeculationRules\b|\bprerendering\b/.test(css), 'style.css: no speculation rules or prerender API allowed');
    });

    it('no page uses the WebNN machine learning API', function() {
        // Every game is plain local logic: nothing builds or
        // runs a neural network through WebNN
        // (navigator.ml, MLContext, MLGraph, MLGraphBuilder,
        // MLTensor, MLOperand, MLActivation, MLInput), which
        // would hand visitor device GPU/NPU compute to a
        // copied-in model snippet. The built-in AI guard
        // above covers the language-model family
        // (LanguageModel, Translator, Summarizer and
        // window.ai), not the WebNN graph API, which has its
        // own navigator entry point and type names.
        // Pre-audit: all 53 pages already comply (none of
        // these APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/navigator\s*\.\s*ml\b/.test(html), `${file}: no navigator.ml allowed`);
            assert.ok(!/\bMLContext\b/.test(html), `${file}: no MLContext allowed`);
            assert.ok(!/\bMLGraph\b/.test(html), `${file}: no MLGraph allowed`);
            assert.ok(!/\bMLGraphBuilder\b/.test(html), `${file}: no MLGraphBuilder allowed`);
            assert.ok(!/\bMLTensor\b/.test(html), `${file}: no MLTensor allowed`);
            assert.ok(!/\bMLOperand\b/.test(html), `${file}: no MLOperand allowed`);
            assert.ok(!/\bMLActivation\b/.test(html), `${file}: no MLActivation allowed`);
            assert.ok(!/\bMLInput\b/.test(html), `${file}: no MLInput allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bMLContext\b|\bMLGraph\b|\bMLGraphBuilder\b|\bMLTensor\b|\bMLOperand\b|\bMLActivation\b|\bMLInput\b/.test(css), 'style.css: no WebNN API allowed');
    });

    it('no page uses the Navigation API', function() {
        // Every game navigates only by ordinary links (the
        // Return to Menu footer and the index Play buttons):
        // nothing intercepts or rewrites navigation through
        // the Navigation API (window.navigation, Navigation,
        // NavigateEvent, NavigationDestination,
        // NavigationTransition, currentEntry,
        // updateCurrentEntry, traverseTo), which can cancel
        // a visitor's navigation, rewrite its destination or
        // traverse session history from script. The
        // programmatic-navigation guard above bans location
        // and history.pushState/replaceState, and the
        // history-traversal guard bans history.back/forward/
        // go, but neither names this newer API, which has its
        // own window entry point and type names.
        // Pre-audit: all 53 pages already comply (none of
        // these APIs appear in any page or in style.css).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/window\s*\.\s*navigation\b/.test(html), `${file}: no window.navigation allowed`);
            assert.ok(!/\bNavigation\b/.test(html), `${file}: no Navigation allowed`);
            assert.ok(!/\bNavigateEvent\b/.test(html), `${file}: no NavigateEvent allowed`);
            assert.ok(!/\bNavigationDestination\b/.test(html), `${file}: no NavigationDestination allowed`);
            assert.ok(!/\bNavigationTransition\b/.test(html), `${file}: no NavigationTransition allowed`);
            assert.ok(!/\bNavigationCurrentEntryChangeEvent\b/.test(html), `${file}: no NavigationCurrentEntryChangeEvent allowed`);
            assert.ok(!/\bcurrentEntry\b/.test(html), `${file}: no navigation.currentEntry allowed`);
            assert.ok(!/\bupdateCurrentEntry\b/.test(html), `${file}: no navigation.updateCurrentEntry allowed`);
            assert.ok(!/\btraverseTo\b/.test(html), `${file}: no navigation.traverseTo allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bNavigation\b|\bNavigateEvent\b|\bNavigationDestination\b|\bNavigationTransition\b|\bNavigationCurrentEntryChangeEvent\b|\bcurrentEntry\b|\bupdateCurrentEntry\b|\btraverseTo\b/.test(css), 'style.css: no Navigation API allowed');
    });


    it('every game page links to the previous and next game in catalog order', function() {
        // Finishing a game used to mean returning to the menu and
        // scrolling again. Each game footer now carries Previous /
        // Next links following the index order, wrapping around at
        // both ends, so the whole collection is one ring a visitor
        // can walk. Names come from the index cards, so a renamed
        // or reordered game must update its neighbours too.
        const names = [...indexHtml.matchAll(/<h2>([^<]+)<\/h2>/g)].map(m => m[1]);
        assert.strictEqual(names.length, indexLinks.length);
        indexLinks.forEach((file, i) => {
            const html = read(file);
            const prev = (i - 1 + indexLinks.length) % indexLinks.length;
            const next = (i + 1) % indexLinks.length;
            assert.ok(html.includes('<nav aria-label="More games"'), `${file}: More games nav required`);
            assert.ok(
                html.includes(`rel="prev" href="${indexLinks[prev]}"`) && html.includes(`Previous: ${names[prev]}</a>`),
                `${file}: previous link must be ${names[prev]} (${indexLinks[prev]})`);
            assert.ok(
                html.includes(`rel="next" href="${indexLinks[next]}"`) && html.includes(`Next: ${names[next]} &rarr;</a>`),
                `${file}: next link must be ${names[next]} (${indexLinks[next]})`);
            assert.strictEqual((html.match(/<a\b[^>]*rel="prev"/g) || []).length, 1, `${file}: exactly one prev anchor`);
            assert.strictEqual((html.match(/<a\b[^>]*rel="next"/g) || []).length, 1, `${file}: exactly one next anchor`);
        });
    });

    it('the five flat-layout games show a visible rules paragraph under the heading', function() {
        // Hex, Quantum, Trio, Ultimate and Twin are the flat-layout
        // pages: unlike the card-layout games they carried no visible
        // rules text at all — their rules lived only in the meta
        // description and the index card, so a visitor who landed
        // directly on the game never saw how to play. Each now has
        // the same instruction paragraph the card games use, placed
        // between the heading and the mode selection.
        const expected = {
            'hex-tac-toe.html': 'board of hexagons',
            'tic-tac-quantum.html': 'quantum moves in two squares',
            'tic-tac-trio.html': 'Three players duel on a 5x5 board',
            'tic-tac-ultimate.html': 'Win small boards to claim spots on the big board',
            'twin-tac-toe.html': 'two separate lines of three',
        };
        for (const [file, phrase] of Object.entries(expected)) {
            const html = read(file);
            const para = html.match(/<p id="gameDescription" class="text-slate-300 text-sm sm:text-base my-4 text-center max-w-xs sm:max-w-sm mx-auto leading-relaxed">([^<]+)<\/p>/);
            assert.ok(para, `${file}: visible rules paragraph required`);
            assert.ok(para[1].includes(phrase), `${file}: rules paragraph must mention "${phrase}"`);
            assert.ok(html.indexOf(para[0]) > html.indexOf('</header>') &&
                html.indexOf(para[0]) < html.indexOf('id="modeSelection"'),
                `${file}: rules paragraph must sit between the heading and the mode selection`);
        }
    });

    it('every page skip-link target is its main landmark or inside it, and is focusable', function() {
        // The skip link is the first thing a keyboard visitor
        // uses: it must land on the main content, not on a
        // heading that sits before <main>. Game pages carry the
        // target on their H1 inside <main>; index.html and
        // 404.html carry it on <main> itself. Pre-audit: 404.html
        // was the only outlier — its target H1 sat in the header
        // before <main>, so Skip jumped to the header instead of
        // the main content; it now matches index.html.
        for (const file of ['index.html', '404.html']) {
            const html = read(file);
            assert.ok(html.includes('<main id="main-content" tabindex="-1">'),
                `${file}: <main> itself must be the focusable skip-link target`);
            assert.strictEqual((html.match(/id="main-content"/g) || []).length, 1,
                `${file}: exactly one #main-content required`);
        }
        for (const file of gameFiles) {
            const html = read(file);
            const mainOpen = html.indexOf('<main');
            const mainClose = html.indexOf('</main>');
            const target = html.indexOf('id="main-content"');
            assert.ok(mainOpen !== -1 && mainClose > mainOpen, `${file}: <main> landmark required`);
            assert.ok(target > mainOpen && target < mainClose,
                `${file}: skip-link target #main-content must be inside <main>`);
            assert.ok(/<h1[^>]*id="main-content"[^>]*tabindex="-1"/.test(html) ||
                /<h1[^>]*tabindex="-1"[^>]*id="main-content"/.test(html),
                `${file}: skip-link target H1 must be focusable (tabindex="-1")`);
        }
    });

    it('no page uses the Media Capabilities API', function() {
        // Every game is plain DOM, CSS and (on 3D Pro) a pinned
        // Three.js module: no page plays, encodes or decodes media,
        // so nothing needs to probe what the visitor's device can
        // decode or encode (navigator.mediaCapabilities,
        // MediaCapabilities, encodingInfo / decodingInfo). Such a
        // probe is device-capability fingerprinting, and no earlier
        // guard names it — the media-session guard covers
        // navigator.mediaSession, the device-enumeration guard
        // covers mediaDevices, and the WebCodecs guard covers the
        // codec classes themselves, but not this capability query.
        // Pre-audit: all 61 pages and style.css already comply
        // (none of these APIs appear anywhere).
        for (const file of ['index.html', '404.html', ...gameFiles]) {
            const html = read(file);
            assert.ok(!/\bmediaCapabilities\b/.test(html), `${file}: no navigator.mediaCapabilities allowed`);
            assert.ok(!/\bMediaCapabilities\b/.test(html), `${file}: no MediaCapabilities API allowed`);
            assert.ok(!/\bencodingInfo\b/.test(html), `${file}: no mediaCapabilities.encodingInfo() allowed`);
            assert.ok(!/\bdecodingInfo\b/.test(html), `${file}: no mediaCapabilities.decodingInfo() allowed`);
        }
        const css = read('style.css');
        assert.ok(!/\bmediaCapabilities\b|\bMediaCapabilities\b|\bencodingInfo\b|\bdecodingInfo\b/.test(css), 'style.css: no Media Capabilities API allowed');
    });

});
