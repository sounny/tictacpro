const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set scrollbar-width (0/61 game pages, 0 in style.css), so
// scrollbars in supporting browsers rendered at the browser's default
// thickness even though scrollbar-color already branded them. Every
// game page now carries scrollbar-width: thin on its html rule,
// immediately after scrollbar-color, alongside the tap-highlight /
// text-size-adjust / overscroll / touch-callout / user-select /
// font-smoothing / text-rendering / scrollbar-gutter / font-kerning /
// font-optical-sizing / font-variant-numeric / accent-color /
// caret-color declarations, and style.css carries the same
// declaration for index.html/404.html.
describe('Game page scrollbar-width stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one scrollbar-width rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/scrollbar-width: thin;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one scrollbar-width rule, got ' + count);
        }
    });

    it('every game page sets the scrollbar width on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*scrollbar-width: thin;[^}]*\}/);
            assert.ok(block, file + ': scrollbar width must sit on the html rule');
            assert.ok(block[0].includes('scrollbar-color: #38bdf8 #0f172a;'),
                file + ': html rule must keep the scrollbar-color declaration');
            assert.ok(block[0].includes('caret-color: #38bdf8;'),
                file + ': html rule must keep the caret-color declaration');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/scrollbar-width: thin;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one scrollbar-width rule, got ' + count);
        const block = css.match(/html \{[^}]*scrollbar-width: thin;[^}]*\}/);
        assert.ok(block, 'style.css: scrollbar width must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('scrollbar-width'),
                file + ': must inherit the scrollbar width from style.css, not duplicate it inline');
        }
    });
});
