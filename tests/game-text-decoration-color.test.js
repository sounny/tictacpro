const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-decoration-color (0/61 game pages, 0 in
// style.css), so a link's underline took the link's own text
// colour, which varies by context, even though the accent,
// caret and scrollbar colours are already pinned to sky
// #38bdf8 and the underline's thickness, style, offset and
// skip-ink are already pinned. Every game page now carries
// text-decoration-color: #38bdf8 on its html rule, immediately
// after text-decoration-style, and style.css carries the same
// declaration for index.html/404.html.
describe('Game page text-decoration-color stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one decoration-color rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-decoration-color: #38bdf8;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one decoration-color rule, got ' + count);
        }
    });

    it('every game page sets text-decoration-color on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-decoration-color: #38bdf8;[^}]*\}/);
            assert.ok(block, file + ': text-decoration-color must sit on the html rule');
            assert.ok(block[0].includes('text-decoration-style: solid;'),
                file + ': html rule must keep the text-decoration-style declaration');
            assert.ok(block[0].includes('text-decoration-thickness: 2px;'),
                file + ': html rule must keep the text-decoration-thickness declaration');
        }
    });

    it('text-decoration-color follows text-decoration-style in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-decoration-style: solid;\n            text-decoration-color: #38bdf8;'),
                file + ': text-decoration-color must immediately follow text-decoration-style');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-decoration-color: #38bdf8;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one decoration-color rule, got ' + count);
        const block = css.match(/html \{[^}]*text-decoration-color: #38bdf8;[^}]*\}/);
        assert.ok(block, 'style.css: text-decoration-color must sit on the html rule');
        assert.ok(css.includes('text-decoration-style: solid;\n    text-decoration-color: #38bdf8;'),
            'style.css: text-decoration-color must immediately follow text-decoration-style');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-decoration-color: #38bdf8'),
                file + ': must inherit text-decoration-color from style.css, not duplicate it inline');
        }
    });
});
