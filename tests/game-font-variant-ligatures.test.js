const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set font-variant-ligatures (0/60 game pages, 0 in style.css),
// so whether Inter's common ligatures rendered depended on each
// browser's default handling, even though font-kerning and
// text-rendering: optimizeLegibility were already set. Every game
// page now carries font-variant-ligatures: common-ligatures on its
// html rule, immediately after text-wrap, and style.css carries the
// same declaration for index.html/404.html.
describe('Game page font-variant-ligatures stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one common-ligatures rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/font-variant-ligatures: common-ligatures;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one common-ligatures rule, got ' + count);
        }
    });

    it('every game page sets font-variant-ligatures on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*font-variant-ligatures: common-ligatures;[^}]*\}/);
            assert.ok(block, file + ': font-variant-ligatures must sit on the html rule');
            assert.ok(block[0].includes('text-wrap: pretty;'),
                file + ': html rule must keep the text-wrap declaration');
            assert.ok(block[0].includes('hyphens: auto;'),
                file + ': html rule must keep the hyphens declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
        }
    });

    it('font-variant-ligatures follows text-wrap in every game page html rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('text-wrap: pretty;\n            font-variant-ligatures: common-ligatures;'),
                file + ': font-variant-ligatures must immediately follow text-wrap');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/font-variant-ligatures: common-ligatures;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one common-ligatures rule, got ' + count);
        const block = css.match(/html \{[^}]*font-variant-ligatures: common-ligatures;[^}]*\}/);
        assert.ok(block, 'style.css: font-variant-ligatures must sit on the html rule');
        assert.ok(css.includes('text-wrap: pretty;\n    font-variant-ligatures: common-ligatures;'),
            'style.css: font-variant-ligatures must immediately follow text-wrap');
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('font-variant-ligatures: common-ligatures'),
                file + ': must inherit font-variant-ligatures from style.css, not duplicate it inline');
        }
    });
});
