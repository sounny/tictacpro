const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set line-height on its html rule (0/61 game pages, 0 in
// style.css), so the root line height depended on the Tailwind
// CDN preflight (1.5) when it loaded and on each browser's own
// default when it did not, even though the pages already pin
// their font kerning, optical sizing and numeric variants.
// Every game page now carries line-height: 1.5 on its html rule,
// immediately after text-decoration-color, matching the
// preflight value the design was built on, and style.css
// carries the same declaration for index.html/404.html.
describe('Game page line-height stylesheet', function() {
    it('the catalog links 62 game pages', function() {
        assert.strictEqual(gameFiles.length, 62, 'expected 62 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one line-height rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/line-height: 1\.5;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one line-height rule, got ' + count);
        }
    });

    it('every game page sets line-height on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*line-height: 1\.5;[^}]*\}/);
            assert.ok(block, file + ': line-height must sit on the html rule');
            assert.ok(block[0].includes('text-decoration-color: #38bdf8;'),
                file + ': html rule must keep the text-decoration-color declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
        }
    });

    it('line-height follows text-decoration-color in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-decoration-color: #38bdf8;\n            line-height: 1.5;'),
                file + ': line-height must immediately follow text-decoration-color');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/line-height: 1\.5;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one line-height 1.5 rule, got ' + count);
        const block = css.match(/html \{[^}]*line-height: 1\.5;[^}]*\}/);
        assert.ok(block, 'style.css: line-height must sit on the html rule');
        assert.ok(css.includes('text-decoration-color: #38bdf8;\n    line-height: 1.5;'),
            'style.css: line-height must immediately follow text-decoration-color');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('line-height: 1.5'),
                file + ': must inherit line-height from style.css, not duplicate it inline');
        }
    });
});
