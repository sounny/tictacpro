const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-underline-offset (0/61 game pages, 0 in
// style.css), so the gap between a link's underline and its text
// depended on each browser's default, even though
// text-decoration-skip-ink: auto already pinned how the underline
// breaks around descenders. Every game page now carries
// text-underline-offset: 3px on its html rule, immediately after
// text-decoration-skip-ink, and style.css carries the same
// declaration for index.html/404.html.
describe('Game page text-underline-offset stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one underline-offset rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-underline-offset: 3px;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one underline-offset rule, got ' + count);
        }
    });

    it('every game page sets text-underline-offset on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-underline-offset: 3px;[^}]*\}/);
            assert.ok(block, file + ': text-underline-offset must sit on the html rule');
            assert.ok(block[0].includes('text-decoration-skip-ink: auto;'),
                file + ': html rule must keep the text-decoration-skip-ink declaration');
            assert.ok(block[0].includes('font-variant-ligatures: common-ligatures;'),
                file + ': html rule must keep the font-variant-ligatures declaration');
        }
    });

    it('text-underline-offset follows text-decoration-skip-ink in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-decoration-skip-ink: auto;\n            text-underline-offset: 3px;'),
                file + ': text-underline-offset must immediately follow text-decoration-skip-ink');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-underline-offset: 3px;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one underline-offset rule, got ' + count);
        const block = css.match(/html \{[^}]*text-underline-offset: 3px;[^}]*\}/);
        assert.ok(block, 'style.css: text-underline-offset must sit on the html rule');
        assert.ok(css.includes('text-decoration-skip-ink: auto;\n    text-underline-offset: 3px;'),
            'style.css: text-underline-offset must immediately follow text-decoration-skip-ink');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-underline-offset: 3px'),
                file + ': must inherit text-underline-offset from style.css, not duplicate it inline');
        }
    });
});
