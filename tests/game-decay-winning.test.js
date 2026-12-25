const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const decayHtml = fs.readFileSync(path.join(root, 'tic-tac-decay.html'), 'utf8');

// Tic Tac Decay is the one variant that does NOT highlight its winning
// cells with bg-yellow-400: its checkWin() adds bg-emerald-600 and
// animate-pulse instead. The shared winning-cell rules in the print and
// forced-colors runs therefore never covered Decay — on paper its print
// block forced every cell white with no emerald rule, and in forced-colors
// (Windows High Contrast) mode its forced-colors block only outlined
// .bg-yellow-400, a class Decay never uses. A finished Decay game would
// show the marks but not which line won in either medium. Decay's print
// block must give .bg-emerald-600 the same treatment the other pages give
// .bg-yellow-400 (pale fill kept by print-color-adjust, heavy dark border),
// and its forced-colors block must give it the same inset Highlight outline.
function mediaBlock(html, marker, file) {
    const start = html.indexOf(marker);
    assert.ok(start >= 0, file + ': ' + marker + ' block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': ' + marker + ' block not closed as expected');
    return html.slice(start, end);
}

describe('Tic Tac Decay — winning-cell highlight in print and forced-colors', function() {
    it('the catalog links 56 game pages', function() {
        assert.strictEqual(gameFiles.length, 56, 'expected 56 game pages, got ' + gameFiles.length);
    });

    it('Decay marks its winning cells with bg-emerald-600, not bg-yellow-400', function() {
        assert.ok(/classList\.add\('bg-emerald-600',\s*'animate-pulse'\)/.test(decayHtml),
            'Decay checkWin must add bg-emerald-600 + animate-pulse to winning cells');
        assert.ok(!/classList\.add\('bg-yellow-400'/.test(decayHtml),
            'Decay must not use the bg-yellow-400 winning highlight');
    });

    it('Decay is the only game page whose script highlights wins with bg-emerald-600', function() {
        let emeraldPages = 0;
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            if (/classList\.add\('bg-emerald-600'/.test(html)) emeraldPages += 1;
        }
        assert.strictEqual(emeraldPages, 1,
            'expected exactly 1 page (Decay) highlighting wins with bg-emerald-600, got ' + emeraldPages);
    });

    it('print keeps Decay\'s winning cells visible with a pale emerald fill and dark border', function() {
        const block = mediaBlock(decayHtml, '@media print', 'tic-tac-decay.html');
        assert.ok(/main \.bg-emerald-600\s*\{[^}]*background:\s*#a7f3d0\s*!important/.test(block),
            'Decay print must fill winning cells pale emerald (#a7f3d0)');
        assert.ok(/main \.bg-emerald-600\s*\{[^}]*border:\s*3px solid #0f172a\s*!important/.test(block),
            'Decay print must border winning cells 3px #0f172a');
        assert.ok(/main \.bg-emerald-600\s*\{[^}]*print-color-adjust:\s*exact/.test(block),
            'Decay print must keep the winning fill with print-color-adjust: exact');
        const cellRule = block.indexOf('main .cell, main [role="button"]');
        const winRule = block.indexOf('main .bg-emerald-600');
        assert.ok(cellRule >= 0 && winRule > cellRule,
            'Decay: .bg-emerald-600 print rule must follow the generic .cell print rule');
    });

    it('forced-colors keeps Decay\'s winning cells visible with an inset Highlight outline', function() {
        const block = mediaBlock(decayHtml, '@media (forced-colors: active)', 'tic-tac-decay.html');
        assert.ok(/\.bg-emerald-600\s*\{[^}]*outline:\s*3px solid Highlight\s*!important/.test(block),
            'Decay forced-colors must give winning cells a Highlight outline');
        assert.ok(/\.bg-emerald-600\s*\{[^}]*outline-offset:\s*-3px/.test(block),
            'Decay forced-colors winning outline must be inset (-3px)');
    });
});
