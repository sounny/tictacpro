const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set accent-color (0/60 game pages, 0 in style.css), so any
// native form control (checkbox, radio, range, progress) rendered in
// the browser's default accent colour instead of the site's sky-400
// brand colour (#38bdf8, the same colour used for ::selection and the
// focus-visible outline). Every game page now carries
// accent-color: #38bdf8 on its html rule, alongside the tap-highlight /
// text-size-adjust / overscroll / touch-callout / user-select /
// font-smoothing / text-rendering / scrollbar-gutter / font-kerning /
// font-optical-sizing / font-variant-numeric declarations, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page accent-color stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one accent-color rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/accent-color: #38bdf8;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one accent-color rule, got ' + count);
        }
    });

    it('every game page sets the accent colour on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*accent-color: #38bdf8;[^}]*\}/);
            assert.ok(block, file + ': accent colour must sit on the html rule');
            assert.ok(block[0].includes('font-variant-numeric: tabular-nums;'),
                file + ': html rule must keep the font-variant-numeric declaration');
            assert.ok(block[0].includes('font-optical-sizing: auto;'),
                file + ': html rule must keep the font-optical-sizing declaration');
            assert.ok(block[0].includes('font-kerning: normal;'),
                file + ': html rule must keep the font-kerning declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/accent-color: #38bdf8;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one accent-color rule, got ' + count);
        const block = css.match(/html \{[^}]*accent-color: #38bdf8;[^}]*\}/);
        assert.ok(block, 'style.css: accent colour must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('accent-color'),
                file + ': must inherit the accent colour from style.css, not duplicate it inline');
        }
    });
});
