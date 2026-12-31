const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-rendering (0/60 game pages, 0 in style.css), so the
// browser used its default text rendering for the Inter typeface, which
// does not prioritise kerning/ligatures for legibility on headings and
// board glyphs. Every game page now carries
// text-rendering: optimizeLegibility on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select / font-smoothing declarations, and style.css carries the
// same declaration for index.html/404.html.
describe('Game page text-rendering stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one text-rendering rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-rendering: optimizeLegibility;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one text-rendering rule, got ' + count);
        }
    });

    it('every game page sets text rendering on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-rendering: optimizeLegibility;[^}]*\}/);
            assert.ok(block, file + ': text rendering must sit on the html rule');
            assert.ok(block[0].includes('-moz-osx-font-smoothing: grayscale;'),
                file + ': html rule must keep the font-smoothing declaration');
            assert.ok(block[0].includes('user-select: none;'),
                file + ': html rule must keep the user-select declaration');
            assert.ok(block[0].includes('overscroll-behavior: none;'),
                file + ': html rule must keep the overscroll declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-rendering: optimizeLegibility;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one text-rendering rule, got ' + count);
        const block = css.match(/html \{[^}]*text-rendering: optimizeLegibility;[^}]*\}/);
        assert.ok(block, 'style.css: text rendering must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-rendering'),
                file + ': must inherit text rendering from style.css, not duplicate it inline');
        }
    });
});
