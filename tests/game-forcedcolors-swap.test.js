const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Tic Tac Swap is the one game whose pending-selection state is carried
// by a single coloured outline: clicking the first piece to swap marks
// it .selected-for-swap, drawn only as a 3px yellow-400 outline. The
// print stylesheet already restates that marker in a darker yellow, but
// forced-colors mode (Windows High Contrast) had no rule for it — and
// forced colors is exactly the mode where a lone author colour cannot
// be trusted to read as "selected" against the system palette. Swap's
// forced-colors block must therefore give .selected-for-swap a system
// Highlight outline at the same +2px offset the normal rule uses, which
// forced-colors mode always honours (the pattern the legal-move,
// guarded-cell and pair-selection runs established).
function forcedColorsBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return html.slice(start, end);
}

describe('Game page forced-colors stylesheet — Swap selected piece', function() {
    it('the catalog links 54 game pages', function() {
        assert.strictEqual(gameFiles.length, 54, 'expected 54 game pages, got ' + gameFiles.length);
    });

    it('forced-colors keeps the selected-for-swap marker visible with a Highlight outline', function() {
        assert.ok(gameFiles.includes('tic-tac-swap.html'), 'tic-tac-swap.html must be a catalog game page');
        const block = forcedColorsBlock('tic-tac-swap.html');
        assert.ok(/\.cell\.selected-for-swap\s*\{\s*outline:\s*3px solid Highlight\s*!important/.test(block),
            'tic-tac-swap.html: forced-colors must give .cell.selected-for-swap a 3px solid Highlight outline');
        assert.ok(/\.cell\.selected-for-swap\s*\{\s*outline:\s*3px solid Highlight\s*!important;\s*outline-offset:\s*2px;/.test(block),
            'tic-tac-swap.html: forced-colors selected-for-swap outline must keep the normal +2px offset');
    });

    it('the selected-piece outline comes after the winning-cell rule', function() {
        const block = forcedColorsBlock('tic-tac-swap.html');
        const winning = block.indexOf('.bg-yellow-400');
        const selected = block.indexOf('.cell.selected-for-swap');
        assert.ok(winning >= 0, 'tic-tac-swap.html: winning-cell forced-colors rule missing');
        assert.ok(selected > winning, 'tic-tac-swap.html: selected-for-swap outline must follow the winning-cell rule');
    });

    it('the state the forced-colors rule targets really is a lone coloured outline, applied on selection', function() {
        const html = fs.readFileSync(path.join(root, 'tic-tac-swap.html'), 'utf8');
        assert.ok(/\.cell\.selected-for-swap\s*\{\s*outline:\s*3px solid #facc15/.test(html),
            'tic-tac-swap.html: selected-for-swap base rule must be the yellow-400 outline');
        assert.ok(/classList\.add\('selected-for-swap'\)/.test(html),
            'tic-tac-swap.html: selection code must add the selected-for-swap class');
        assert.ok(/\.cell\.selected-for-swap\s*\{\s*outline:\s*3px solid #a16207\s*!important/.test(html),
            'tic-tac-swap.html: print rule must restate the selected-for-swap outline (the gap was forced-colors only)');
    });

    it('no other game page uses the selected-for-swap state', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-swap.html') continue;
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!html.includes('selected-for-swap'), file + ': unexpected selected-for-swap state');
        }
    });
});
