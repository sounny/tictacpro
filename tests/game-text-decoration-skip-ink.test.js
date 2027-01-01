const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-decoration-skip-ink (0/61 game pages, 0 in
// style.css), so whether an underline broke around descenders
// (g, j, p, q, y) on the Return to Menu and other links depended
// on each browser's default, even though the rest of the link
// text rendering was already pinned down. Every game page now
// carries text-decoration-skip-ink: auto on its html rule,
// immediately after font-variant-ligatures, and style.css carries
// the same declaration for index.html/404.html.
describe('Game page text-decoration-skip-ink stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one skip-ink rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-decoration-skip-ink: auto;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one skip-ink rule, got ' + count);
        }
    });

    it('every game page sets text-decoration-skip-ink on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-decoration-skip-ink: auto;[^}]*\}/);
            assert.ok(block, file + ': text-decoration-skip-ink must sit on the html rule');
            assert.ok(block[0].includes('font-variant-ligatures: common-ligatures;'),
                file + ': html rule must keep the font-variant-ligatures declaration');
            assert.ok(block[0].includes('text-wrap: pretty;'),
                file + ': html rule must keep the text-wrap declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
        }
    });

    it('text-decoration-skip-ink follows font-variant-ligatures in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('font-variant-ligatures: common-ligatures;\n            text-decoration-skip-ink: auto;'),
                file + ': text-decoration-skip-ink must immediately follow font-variant-ligatures');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-decoration-skip-ink: auto;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one skip-ink rule, got ' + count);
        const block = css.match(/html \{[^}]*text-decoration-skip-ink: auto;[^}]*\}/);
        assert.ok(block, 'style.css: text-decoration-skip-ink must sit on the html rule');
        assert.ok(css.includes('font-variant-ligatures: common-ligatures;\n    text-decoration-skip-ink: auto;'),
            'style.css: text-decoration-skip-ink must immediately follow font-variant-ligatures');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-decoration-skip-ink: auto'),
                file + ': must inherit text-decoration-skip-ink from style.css, not duplicate it inline');
        }
    });
});
