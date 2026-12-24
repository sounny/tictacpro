const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Three game states are conveyed ONLY by a box-shadow: Knight's legal-move
// hint (.cell.legal, inset yellow shadow), Loot's guarded mark
// (.cell.guarded, inset yellow shadow) and Quantum's pair selection
// (Tailwind's ring-2 / ring-yellow-400, which is a box-shadow). In
// forced-colors mode (Windows High Contrast) the browser sets every
// box-shadow to none, so all three indicators would vanish — a Knight
// player could not see which moves are legal, a Loot player could not see
// which mark is shielded, and a Quantum player could not see which cell
// they had selected. Each page's forced-colors block must therefore give
// the same state a system Highlight outline, which forced-colors mode
// always honours (the pattern the winning-cell run established).
const shadowStates = [
    {
        file: 'tic-tac-knight.html',
        selector: '.cell.legal',
        offset: '-3px',
        baseRule: /\.cell\.legal\s*\{[^}]*box-shadow:\s*inset 0 0 0 3px #facc15/,
        baseLabel: 'Knight legal-move hint is an inset box-shadow',
    },
    {
        file: 'tic-tac-loot.html',
        selector: '.cell.guarded',
        offset: '-3px',
        baseRule: /\.cell\.guarded\s*\{[^}]*box-shadow:\s*inset 0 0 0 3px #facc15/,
        baseLabel: 'Loot guarded mark is an inset box-shadow',
    },
    {
        file: 'tic-tac-quantum.html',
        selector: '.ring-yellow-400',
        offset: '2px',
        baseRule: /classList\.add\('ring-2',\s*'ring-yellow-400'\)/,
        baseLabel: 'Quantum selection adds the Tailwind ring (box-shadow) classes',
    },
];

function forcedColorsBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return html.slice(start, end);
}

describe('Game page forced-colors stylesheet — shadow-only state indicators', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('forced-colors keeps each shadow-only state visible with a Highlight outline', function() {
        for (const state of shadowStates) {
            assert.ok(gameFiles.includes(state.file), state.file + ' must be a catalog game page');
            const block = forcedColorsBlock(state.file);
            const rule = new RegExp(state.selector.replace(/\./g, '\\.') + '\\s*\\{[^}]*outline:\\s*3px solid Highlight\\s*!important');
            assert.ok(rule.test(block),
                state.file + ': forced-colors must give ' + state.selector + ' a Highlight outline');
            const offset = new RegExp(state.selector.replace(/\./g, '\\.') + '\\s*\\{[^}]*outline-offset:\\s*' + state.offset.replace('-', '\\-'));
            assert.ok(offset.test(block),
                state.file + ': forced-colors ' + state.selector + ' outline-offset must be ' + state.offset);
        }
    });

    it('the states the forced-colors rules target really are shadow-only', function() {
        for (const state of shadowStates) {
            const html = fs.readFileSync(path.join(root, state.file), 'utf8');
            assert.ok(state.baseRule.test(html), state.file + ': ' + state.baseLabel);
        }
    });
});
