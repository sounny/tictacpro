const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set font-optical-sizing (0/60 game pages, 0 in style.css), so
// whether Inter is rendered at the optical size matching the text size
// depended on each browser's default. Every game page now carries
// font-optical-sizing: auto on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll / touch-callout /
// user-select / font-smoothing / text-rendering / scrollbar-gutter /
// font-kerning declarations, and style.css carries the same declaration
// for index.html/404.html.
describe('Game page font-optical-sizing stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one font-optical-sizing rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/font-optical-sizing: auto;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one font-optical-sizing rule, got ' + count);
        }
    });

    it('every game page sets optical sizing on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*font-optical-sizing: auto;[^}]*\}/);
            assert.ok(block, file + ': optical sizing must sit on the html rule');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
            assert.ok(block[0].includes('text-rendering: optimizeLegibility;'),
                file + ': html rule must keep the text-rendering declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/font-optical-sizing: auto;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one font-optical-sizing rule, got ' + count);
        const block = css.match(/html \{[^}]*font-optical-sizing: auto;[^}]*\}/);
        assert.ok(block, 'style.css: optical sizing must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('font-optical-sizing'),
                file + ': must inherit optical sizing from style.css, not duplicate it inline');
        }
    });
});
