const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-decoration-style (0/61 game pages, 0 in
// style.css), so whether a link's underline rendered solid or in
// another style depended on each browser's default, even though
// text-decoration-thickness: 2px already pinned its thickness.
// Every game page now carries text-decoration-style: solid on
// its html rule, immediately after text-decoration-thickness, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page text-decoration-style stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one decoration-style rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-decoration-style: solid;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one decoration-style rule, got ' + count);
        }
    });

    it('every game page sets text-decoration-style on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-decoration-style: solid;[^}]*\}/);
            assert.ok(block, file + ': text-decoration-style must sit on the html rule');
            assert.ok(block[0].includes('text-decoration-thickness: 2px;'),
                file + ': html rule must keep the text-decoration-thickness declaration');
            assert.ok(block[0].includes('text-underline-offset: 3px;'),
                file + ': html rule must keep the text-underline-offset declaration');
        }
    });

    it('text-decoration-style follows text-decoration-thickness in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-decoration-thickness: 2px;\n            text-decoration-style: solid;'),
                file + ': text-decoration-style must immediately follow text-decoration-thickness');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-decoration-style: solid;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one decoration-style rule, got ' + count);
        const block = css.match(/html \{[^}]*text-decoration-style: solid;[^}]*\}/);
        assert.ok(block, 'style.css: text-decoration-style must sit on the html rule');
        assert.ok(css.includes('text-decoration-thickness: 2px;\n    text-decoration-style: solid;'),
            'style.css: text-decoration-style must immediately follow text-decoration-thickness');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-decoration-style: solid'),
                file + ': must inherit text-decoration-style from style.css, not duplicate it inline');
        }
    });
});
