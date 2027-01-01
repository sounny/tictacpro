const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set overflow-wrap (0/61 game pages, 0 in style.css), so a
// long unbroken word in a status line, heading or button could
// overflow its container on narrow screens instead of wrapping.
// Every game page now carries overflow-wrap: break-word on its html
// rule, immediately after scroll-behavior, alongside the tap-highlight
// / text-size-adjust / overscroll / touch-callout / user-select /
// font-smoothing / text-rendering / scrollbar-gutter / font-kerning /
// font-optical-sizing / font-variant-numeric / accent-color /
// caret-color / scrollbar-color / scrollbar-width declarations, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page overflow-wrap stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one break-word overflow-wrap rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/overflow-wrap: break-word;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one break-word overflow-wrap rule, got ' + count);
        }
    });

    it('every game page sets overflow-wrap on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*overflow-wrap: break-word;[^}]*\}/);
            assert.ok(block, file + ': overflow-wrap must sit on the html rule');
            assert.ok(block[0].includes('scroll-behavior: smooth;'),
                file + ': html rule must keep the scroll-behavior declaration');
            assert.ok(block[0].includes('scrollbar-width: thin;'),
                file + ': html rule must keep the scrollbar-width declaration');
            assert.ok(block[0].includes('scrollbar-color: #38bdf8 #0f172a;'),
                file + ': html rule must keep the scrollbar-color declaration');
        }
    });

    it('overflow-wrap follows scroll-behavior in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('scroll-behavior: smooth;\n            overflow-wrap: break-word;'),
                file + ': overflow-wrap must immediately follow scroll-behavior');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/overflow-wrap: break-word;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one break-word overflow-wrap rule, got ' + count);
        const block = css.match(/html \{[^}]*overflow-wrap: break-word;[^}]*\}/);
        assert.ok(block, 'style.css: overflow-wrap must sit on the html rule');
        assert.ok(css.includes('scroll-behavior: smooth;\n    overflow-wrap: break-word;'),
            'style.css: overflow-wrap must immediately follow scroll-behavior');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('overflow-wrap: break-word'),
                file + ': must inherit overflow-wrap from style.css, not duplicate it inline');
        }
    });
});
