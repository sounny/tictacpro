const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set scrollbar-gutter (0/61 game pages, 0 in style.css), so when
// a vertical scrollbar appeared or disappeared (for example when the
// end-game modal opened or the catalog filtered) the page content could
// shift sideways by the scrollbar width. Every game page now carries
// scrollbar-gutter: stable on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select / font-smoothing / text-rendering declarations, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page scrollbar-gutter stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one scrollbar-gutter rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/scrollbar-gutter: stable;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one scrollbar-gutter rule, got ' + count);
        }
    });

    it('every game page sets scrollbar gutter on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*scrollbar-gutter: stable;[^}]*\}/);
            assert.ok(block, file + ': scrollbar gutter must sit on the html rule');
            assert.ok(block[0].includes('text-rendering: optimizeLegibility;'),
                file + ': html rule must keep the text-rendering declaration');
            assert.ok(block[0].includes('user-select: none;'),
                file + ': html rule must keep the user-select declaration');
            assert.ok(block[0].includes('overscroll-behavior: none;'),
                file + ': html rule must keep the overscroll declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/scrollbar-gutter: stable;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one scrollbar-gutter rule, got ' + count);
        const block = css.match(/html \{[^}]*scrollbar-gutter: stable;[^}]*\}/);
        assert.ok(block, 'style.css: scrollbar gutter must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('scrollbar-gutter'),
                file + ': must inherit scrollbar gutter from style.css, not duplicate it inline');
        }
    });
});
