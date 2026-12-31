const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-decoration-thickness (0/61 game pages, 0 in
// style.css), so the thickness of a link's underline depended on
// each browser's default, even though text-underline-offset: 3px
// already pinned the gap between the underline and its text.
// Every game page now carries text-decoration-thickness: 2px on
// its html rule, immediately after text-underline-offset, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page text-decoration-thickness stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one decoration-thickness rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-decoration-thickness: 2px;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one decoration-thickness rule, got ' + count);
        }
    });

    it('every game page sets text-decoration-thickness on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-decoration-thickness: 2px;[^}]*\}/);
            assert.ok(block, file + ': text-decoration-thickness must sit on the html rule');
            assert.ok(block[0].includes('text-underline-offset: 3px;'),
                file + ': html rule must keep the text-underline-offset declaration');
            assert.ok(block[0].includes('text-decoration-skip-ink: auto;'),
                file + ': html rule must keep the text-decoration-skip-ink declaration');
        }
    });

    it('text-decoration-thickness follows text-underline-offset in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-underline-offset: 3px;\n            text-decoration-thickness: 2px;'),
                file + ': text-decoration-thickness must immediately follow text-underline-offset');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-decoration-thickness: 2px;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one decoration-thickness rule, got ' + count);
        const block = css.match(/html \{[^}]*text-decoration-thickness: 2px;[^}]*\}/);
        assert.ok(block, 'style.css: text-decoration-thickness must sit on the html rule');
        assert.ok(css.includes('text-underline-offset: 3px;\n    text-decoration-thickness: 2px;'),
            'style.css: text-decoration-thickness must immediately follow text-underline-offset');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-decoration-thickness: 2px'),
                file + ': must inherit text-decoration-thickness from style.css, not duplicate it inline');
        }
    });
});
