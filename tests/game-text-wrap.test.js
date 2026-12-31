const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set text-wrap (0/60 game pages, 0 in style.css), so browsers
// wrapped status lines, headings and descriptions with the default
// greedy algorithm, which can leave a single short word alone on the
// last line. Every game page now carries text-wrap: pretty on its
// html rule, immediately after hyphens, and style.css carries the
// same declaration for index.html/404.html.
describe('Game page text-wrap stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one pretty text-wrap rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/text-wrap: pretty;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one pretty text-wrap rule, got ' + count);
        }
    });

    it('every game page sets text-wrap on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*text-wrap: pretty;[^}]*\}/);
            assert.ok(block, file + ': text-wrap must sit on the html rule');
            assert.ok(block[0].includes('hyphens: auto;'),
                file + ': html rule must keep the hyphens declaration');
            assert.ok(block[0].includes('overflow-wrap: break-word;'),
                file + ': html rule must keep the overflow-wrap declaration');
            assert.ok(block[0].includes('scroll-behavior: smooth;'),
                file + ': html rule must keep the scroll-behavior declaration');
        }
    });

    it('text-wrap follows hyphens in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('hyphens: auto;\n            text-wrap: pretty;'),
                file + ': text-wrap must immediately follow hyphens');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/text-wrap: pretty;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one pretty text-wrap rule, got ' + count);
        const block = css.match(/html \{[^}]*text-wrap: pretty;[^}]*\}/);
        assert.ok(block, 'style.css: text-wrap must sit on the html rule');
        assert.ok(css.includes('hyphens: auto;\n    text-wrap: pretty;'),
            'style.css: text-wrap must immediately follow hyphens');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('text-wrap: pretty'),
                file + ': must inherit text-wrap from style.css, not duplicate it inline');
        }
    });
});
