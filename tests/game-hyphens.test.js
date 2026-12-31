const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set hyphens (0/61 game pages, 0 in style.css), so a long
// word that must wrap on a narrow screen could only break at an
// arbitrary character via overflow-wrap. Every game page now carries
// hyphens: auto on its html rule, immediately after overflow-wrap
// (every page declares lang="en", which hyphenation requires),
// alongside the tap-highlight / text-size-adjust / overscroll /
// touch-callout / user-select / font-smoothing / text-rendering /
// scrollbar-gutter / font-kerning / font-optical-sizing /
// font-variant-numeric / accent-color / caret-color /
// scrollbar-color / scrollbar-width / scroll-behavior declarations,
// and style.css carries the same declaration for index.html/404.html.
describe('Game page hyphens stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one auto hyphens rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/hyphens: auto;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one auto hyphens rule, got ' + count);
        }
    });

    it('every game page sets hyphens on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*hyphens: auto;[^}]*\}/);
            assert.ok(block, file + ': hyphens must sit on the html rule');
            assert.ok(block[0].includes('overflow-wrap: break-word;'),
                file + ': html rule must keep the overflow-wrap declaration');
            assert.ok(block[0].includes('scroll-behavior: smooth;'),
                file + ': html rule must keep the scroll-behavior declaration');
            assert.ok(block[0].includes('scrollbar-width: thin;'),
                file + ': html rule must keep the scrollbar-width declaration');
        }
    });

    it('hyphens follows overflow-wrap in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('overflow-wrap: break-word;\n            hyphens: auto;'),
                file + ': hyphens must immediately follow overflow-wrap');
            assert.ok(html.includes('<html lang="en"'),
                file + ': hyphens auto requires a declared language');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/hyphens: auto;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one auto hyphens rule, got ' + count);
        const block = css.match(/html \{[^}]*hyphens: auto;[^}]*\}/);
        assert.ok(block, 'style.css: hyphens must sit on the html rule');
        assert.ok(css.includes('overflow-wrap: break-word;\n    hyphens: auto;'),
            'style.css: hyphens must immediately follow overflow-wrap');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('hyphens: auto'),
                file + ': must inherit hyphens from style.css, not duplicate it inline');
        }
    });
});
