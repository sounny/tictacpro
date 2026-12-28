const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, '404.html'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

function metaContent(doc, attr, name) {
    const match = doc.match(new RegExp('<meta ' + attr + '="' + name + '" content="([^"]*)"'));
    return match ? match[1] : null;
}

// 404.html is excluded from the catalog guards (it has no canonical, is
// not in the sitemap and carries no game head links by design), so none
// of them watch it — yet it hard-codes the variant count in its meta,
// Open Graph and Twitter descriptions, its image alt text and its body
// copy. That is exactly the drift the catalog description suffered when
// Stack became variant 55. These tests pin the 404 page's own contract.
describe('404 page', function() {
    it('is excluded from indexing but still follows links', function() {
        assert.strictEqual(metaContent(html, 'name', 'robots'), 'noindex, follow',
            '404.html must stay noindex, follow');
    });

    it('carries no canonical and is absent from the sitemap', function() {
        assert.ok(!html.includes('rel="canonical"'), '404.html must not declare a canonical');
        assert.ok(!sitemap.includes('404'), 'sitemap.xml must not list the 404 page');
    });

    it('carries the site Google Analytics tag', function() {
        assert.ok(html.includes('G-8JGCM2H8Y4'), '404.html must carry the GA4 measurement ID');
    });

    it('has exactly one main, header, footer and h1, with a working skip link', function() {
        for (const tag of ['main', 'header', 'footer', 'h1']) {
            const opens = [...html.matchAll(new RegExp('<' + tag + '(\\s|>)', 'g'))].length;
            assert.strictEqual(opens, 1, '404.html must have exactly one <' + tag + '>');
        }
        assert.ok(html.includes('<a href="#main-content" class="skip-link">'),
            '404.html must carry the skip link');
        assert.ok(html.includes('<main id="main-content" tabindex="-1">'),
            'the skip link target #main-content must exist on <main>');
    });

    it('links back to the collection', function() {
        assert.ok(html.includes('<a href="index.html" class="play-button">Return to Menu</a>'),
            '404.html must link back to index.html');
    });

    it('every variant count it states equals the true catalog size', function() {
        const stated = [
            ...html.matchAll(/(\d+) tic tac toe variants/g),
            ...html.matchAll(/all (\d+) tic tac toe/g),
        ].map((m) => Number(m[1]));
        assert.ok(stated.length >= 5,
            'expected at least 5 stated counts (descriptions, image alt, body), got ' + stated.length);
        for (const n of stated) {
            assert.strictEqual(n, gameFiles.length,
                '404.html states ' + n + ' variants but the catalog has ' + gameFiles.length);
        }
    });

    it('og and twitter descriptions match the meta description', function() {
        const description = metaContent(html, 'name', 'description');
        assert.ok(description, '404.html must carry a meta description');
        assert.strictEqual(metaContent(html, 'property', 'og:description'), description,
            'og:description must equal the meta description');
        assert.strictEqual(metaContent(html, 'name', 'twitter:description'), description,
            'twitter:description must equal the meta description');
        assert.strictEqual(metaContent(html, 'property', 'og:title'), 'Page Not Found - Tic Tac Pro',
            'og:title must match the page title');
    });
});
