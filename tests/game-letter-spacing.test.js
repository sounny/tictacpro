const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set letter-spacing on its html rule (0/61 game pages,
// 0 in style.css), so the tracking of body text depended on
// each browser's default and on whether the Tailwind CDN
// preflight loaded, even though the pages already pin their
// line height, font kerning, optical sizing and numeric
// variants. Every game page now carries letter-spacing: normal
// on its html rule, immediately after line-height, matching
// the preflight value the design was built on, and style.css
// carries the same declaration for index.html/404.html.
describe('Game page letter-spacing stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one letter-spacing rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/letter-spacing: normal;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one letter-spacing rule, got ' + count);
        }
    });

    it('every game page sets letter-spacing on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*letter-spacing: normal;[^}]*\}/);
            assert.ok(block, file + ': letter-spacing must sit on the html rule');
            assert.ok(block[0].includes('line-height: 1.5;'),
                file + ': html rule must keep the line-height declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
        }
    });

    it('letter-spacing follows line-height in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('line-height: 1.5;\n            letter-spacing: normal;'),
                file + ': letter-spacing must immediately follow line-height');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/letter-spacing: normal;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one letter-spacing normal rule, got ' + count);
        const block = css.match(/html \{[^}]*letter-spacing: normal;[^}]*\}/);
        assert.ok(block, 'style.css: letter-spacing must sit on the html rule');
        assert.ok(css.includes('line-height: 1.5;\n    letter-spacing: normal;'),
            'style.css: letter-spacing must immediately follow line-height');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('letter-spacing: normal'),
                file + ': must inherit letter-spacing from style.css, not duplicate it inline');
        }
    });
});
