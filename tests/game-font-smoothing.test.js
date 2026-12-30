const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set font smoothing (0/60 game pages, 0 in style.css), so the
// Inter text on the dark slate theme rendered with the browser's default
// subpixel smoothing, which looks heavier and less crisp on macOS/WebKit.
// Every game page now carries -webkit-font-smoothing: antialiased and
// -moz-osx-font-smoothing: grayscale on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select declarations, and style.css carries the same declarations
// for index.html/404.html.
describe('Game page font-smoothing stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one font-smoothing pair', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const webkit = (html.match(/-webkit-font-smoothing: antialiased;/g) || []).length;
            const moz = (html.match(/-moz-osx-font-smoothing: grayscale;/g) || []).length;
            assert.strictEqual(webkit, 1, file + ': expected exactly one -webkit-font-smoothing rule, got ' + webkit);
            assert.strictEqual(moz, 1, file + ': expected exactly one -moz-osx-font-smoothing rule, got ' + moz);
        }
    });

    it('every game page sets font smoothing on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*-moz-osx-font-smoothing: grayscale;[^}]*\}/);
            assert.ok(block, file + ': font smoothing must sit on the html rule');
            assert.ok(block[0].includes('-webkit-font-smoothing: antialiased;'),
                file + ': html rule must carry the -webkit-font-smoothing declaration');
            assert.ok(block[0].includes('user-select: none;'),
                file + ': html rule must keep the user-select declaration');
            assert.ok(block[0].includes('overscroll-behavior: none;'),
                file + ': html rule must keep the overscroll declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const webkit = (css.match(/-webkit-font-smoothing: antialiased;/g) || []).length;
        const moz = (css.match(/-moz-osx-font-smoothing: grayscale;/g) || []).length;
        assert.strictEqual(webkit, 1, 'style.css: expected exactly one -webkit-font-smoothing rule, got ' + webkit);
        assert.strictEqual(moz, 1, 'style.css: expected exactly one -moz-osx-font-smoothing rule, got ' + moz);
        const block = css.match(/html \{[^}]*-moz-osx-font-smoothing: grayscale;[^}]*\}/);
        assert.ok(block, 'style.css: font smoothing must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('font-smoothing'),
                file + ': must inherit font smoothing from style.css, not duplicate it inline');
        }
    });
});
