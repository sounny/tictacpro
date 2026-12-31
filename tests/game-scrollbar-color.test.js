const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set scrollbar-color (0/61 game pages, 0 in style.css), so
// scrollbars in supporting browsers rendered in the browser's default
// colours instead of the site's branding. Every game page now carries
// scrollbar-color: #38bdf8 #0f172a on its html rule (sky-400 thumb on a
// slate-900 track, the same colours used for ::selection, the
// focus-visible outline, accent-color and caret-color), alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select / font-smoothing / text-rendering / scrollbar-gutter /
// font-kerning / font-optical-sizing / font-variant-numeric /
// accent-color / caret-color declarations, and style.css carries the
// same declaration for index.html/404.html.
describe('Game page scrollbar-color stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one scrollbar-color rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/scrollbar-color: #38bdf8 #0f172a;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one scrollbar-color rule, got ' + count);
        }
    });

    it('every game page sets the scrollbar colour on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*scrollbar-color: #38bdf8 #0f172a;[^}]*\}/);
            assert.ok(block, file + ': scrollbar colour must sit on the html rule');
            assert.ok(block[0].includes('caret-color: #38bdf8;'),
                file + ': html rule must keep the caret-color declaration');
            assert.ok(block[0].includes('accent-color: #38bdf8;'),
                file + ': html rule must keep the accent-color declaration');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/scrollbar-color: #38bdf8 #0f172a;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one scrollbar-color rule, got ' + count);
        const block = css.match(/html \{[^}]*scrollbar-color: #38bdf8 #0f172a;[^}]*\}/);
        assert.ok(block, 'style.css: scrollbar colour must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('scrollbar-color'),
                file + ': must inherit the scrollbar colour from style.css, not duplicate it inline');
        }
    });
});
