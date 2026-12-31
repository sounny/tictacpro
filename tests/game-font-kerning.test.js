const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set font-kerning (0/60 game pages, 0 in style.css), so kerning
// of the Inter typeface depended on each browser's default handling of
// the font's kern table. Every game page now carries
// font-kerning: normal on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select / font-smoothing / text-rendering / scrollbar-gutter
// declarations, and style.css carries the same declaration for
// index.html/404.html.
describe('Game page font-kerning stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one font-kerning rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/font-kerning: normal;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one font-kerning rule, got ' + count);
        }
    });

    it('every game page sets font kerning on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*font-kerning: normal;[^}]*\}/);
            assert.ok(block, file + ': font kerning must sit on the html rule');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
            assert.ok(block[0].includes('text-rendering: optimizeLegibility;'),
                file + ': html rule must keep the text-rendering declaration');
            assert.ok(block[0].includes('user-select: none;'),
                file + ': html rule must keep the user-select declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/font-kerning: normal;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one font-kerning rule, got ' + count);
        const block = css.match(/html \{[^}]*font-kerning: normal;[^}]*\}/);
        assert.ok(block, 'style.css: font kerning must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('font-kerning'),
                file + ': must inherit font kerning from style.css, not duplicate it inline');
        }
    });
});
