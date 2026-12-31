const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set font-variant-numeric (0/61 game pages, 0 in style.css), so
// digits in timers, scores and move counts rendered with proportional
// widths and shifted as their values changed (e.g. the Blitz countdown).
// Every game page now carries font-variant-numeric: tabular-nums on its
// html rule, alongside the tap-highlight / text-size-adjust / overscroll /
// touch-callout / user-select / font-smoothing / text-rendering /
// scrollbar-gutter / font-kerning / font-optical-sizing declarations, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page font-variant-numeric stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one font-variant-numeric rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/font-variant-numeric: tabular-nums;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one font-variant-numeric rule, got ' + count);
        }
    });

    it('every game page sets tabular numerals on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*font-variant-numeric: tabular-nums;[^}]*\}/);
            assert.ok(block, file + ': tabular numerals must sit on the html rule');
            assert.ok(block[0].includes('font-optical-sizing: auto;'),
                file + ': html rule must keep the font-optical-sizing declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
            assert.ok(block[0].includes('scrollbar-gutter: stable;'),
                file + ': html rule must keep the scrollbar-gutter declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/font-variant-numeric: tabular-nums;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one font-variant-numeric rule, got ' + count);
        const block = css.match(/html \{[^}]*font-variant-numeric: tabular-nums;[^}]*\}/);
        assert.ok(block, 'style.css: tabular numerals must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('font-variant-numeric'),
                file + ': must inherit tabular numerals from style.css, not duplicate it inline');
        }
    });
});
