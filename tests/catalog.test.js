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
    .filter(name => name.endsWith('.html') && name !== 'index.html')
    .sort();

const indexHtml = read('index.html');
const indexLinks = [...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map(m => m[1]);

describe('Catalog integrity (index, README, sitemap)', function() {
    it('collects exactly 50 game variants', function() {
        assert.strictEqual(gameFiles.length, 50);
    });

    it('index.html links to every game exactly once, with no extras', function() {
        assert.strictEqual(indexLinks.length, 50);
        assert.strictEqual(new Set(indexLinks).size, 50, 'index links must be unique');
        assert.deepStrictEqual([...indexLinks].sort(), gameFiles);
    });

    it('every game page links back to index.html', function() {
        for (const file of gameFiles) {
            assert.ok(read(file).includes('href="index.html"'), `${file} must link back to index.html`);
        }
    });

    it('README names every game file and states the 50-variant count', function() {
        const readme = read('README.md');
        assert.ok(readme.includes('50'), 'README must state the variant count');
        for (const file of gameFiles) {
            assert.ok(readme.includes(file), `README must list ${file}`);
        }
    });

    it('sitemap.xml lists the catalog root and every game page exactly once', function() {
        const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
        const expected = [SITE, ...gameFiles.map(file => SITE + file)].sort();
        assert.strictEqual(locs.length, 51);
        assert.deepStrictEqual([...locs].sort(), expected);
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

    it('there is one test file per variant (50 suites)', function() {
        const suites = fs.readdirSync(path.join(root, 'tests'))
            .filter(name => name.endsWith('.test.js') && name !== 'catalog.test.js');
        assert.strictEqual(suites.length, 50);
    });
});
