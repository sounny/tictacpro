const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set user-select (0/61 game pages, 0 in style.css), so rapid
// tapping or a drag across the board selected the X/O glyphs and page
// text mid-game, leaving stray highlighted text and interfering with
// the next tap. Every game page now carries -webkit-user-select: none
// and user-select: none on its html rule, alongside the tap-highlight /
// text-size-adjust / overscroll / touch-callout declarations, and
// style.css carries the same declarations for index.html/404.html.
describe('Game page user-select stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one user-select pair', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const webkit = (html.match(/-webkit-user-select: none;/g) || []).length;
            const standard = (html.match(/(?<!-webkit-)user-select: none;/g) || []).length;
            assert.strictEqual(webkit, 1, file + ': expected exactly one -webkit-user-select rule, got ' + webkit);
            assert.strictEqual(standard, 1, file + ': expected exactly one user-select rule, got ' + standard);
        }
    });

    it('every game page sets user-select on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*user-select: none;[^}]*\}/);
            assert.ok(block, file + ': user-select: none must sit on the html rule');
            assert.ok(block[0].includes('-webkit-touch-callout: none;'),
                file + ': html rule must keep the touch-callout declaration');
            assert.ok(block[0].includes('overscroll-behavior: none;'),
                file + ': html rule must keep the overscroll declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const webkit = (css.match(/-webkit-user-select: none;/g) || []).length;
        const standard = (css.match(/(?<!-webkit-)user-select: none;/g) || []).length;
        assert.strictEqual(webkit, 1, 'style.css: expected exactly one -webkit-user-select rule, got ' + webkit);
        assert.strictEqual(standard, 1, 'style.css: expected exactly one user-select rule, got ' + standard);
        const block = css.match(/html \{[^}]*user-select: none;[^}]*\}/);
        assert.ok(block, 'style.css: user-select: none must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('user-select'),
                file + ': must inherit user-select from style.css, not duplicate it inline');
        }
    });
});
