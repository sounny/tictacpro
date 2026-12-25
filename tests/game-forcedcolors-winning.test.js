const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// When a game is won, 46 variants highlight the winning cells in script by
// adding the Tailwind classes bg-yellow-400 and text-slate-800. In
// forced-colors mode (Windows High Contrast) the browser overrides every
// background with system colours, so that yellow fill disappears: a
// finished game would show the marks but not which line won — the same
// failure the print runs fixed for paper. Every game page's forced-colors
// block must therefore give .bg-yellow-400 cells a system Highlight
// outline (inset, so neighbouring winning cells stay individually
// visible), which forced-colors mode always honours.
function forcedColorsBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return html.slice(start, end);
}

describe('Game page forced-colors stylesheet — winning-cell highlight', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('forced-colors keeps the winning-cell highlight visible on every game page', function() {
        for (const file of gameFiles) {
            const block = forcedColorsBlock(file);
            assert.ok(/\.bg-yellow-400\s*\{[^}]*outline:\s*3px solid Highlight\s*!important/.test(block),
                file + ': forced-colors must give winning cells a Highlight outline');
            assert.ok(/\.bg-yellow-400\s*\{[^}]*outline-offset:\s*-3px/.test(block),
                file + ': forced-colors winning outline must be inset (-3px)');
        }
    });

    it('the highlight classes the forced-colors rule targets really are used to mark wins', function() {
        let highlightPages = 0;
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            if (/classList\.add\('bg-yellow-400',\s*'text-slate-800'\)/.test(html)) highlightPages += 1;
        }
        assert.strictEqual(highlightPages, 46,
            'expected 46 pages highlighting winning cells with bg-yellow-400, got ' + highlightPages);
    });
});
