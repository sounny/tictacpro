const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set overscroll-behavior (0/61 game pages, 0 in style.css), so
// a scroll or swipe past the end of a game page chained to the parent
// scroll and, on mobile Chrome, could trigger pull-to-refresh mid-game,
// losing the board. Every game page now carries overscroll-behavior:
// none on its html rule (the root element's value propagates to the
// viewport), alongside the tap-highlight / text-size-adjust rules, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page overscroll stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one overscroll-behavior rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/overscroll-behavior: none;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one overscroll-behavior rule, got ' + count);
        }
    });

    it('every game page sets overscroll-behavior on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*overscroll-behavior: none;[^}]*\}/);
            assert.ok(block, file + ': overscroll-behavior: none must sit on the html rule');
            assert.ok(block[0].includes('-webkit-tap-highlight-color: transparent;'),
                file + ': html rule must keep the tap-highlight declaration');
            assert.ok(block[0].includes('text-size-adjust: 100%;'),
                file + ': html rule must keep the text-size-adjust declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/overscroll-behavior: none;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one overscroll-behavior rule, got ' + count);
        const block = css.match(/html \{[^}]*overscroll-behavior: none;[^}]*\}/);
        assert.ok(block, 'style.css: overscroll-behavior: none must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('overscroll-behavior'),
                file + ': must inherit overscroll-behavior from style.css, not duplicate it inline');
        }
    });
});
