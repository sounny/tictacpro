const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Ultimate marks the one playable mini board ONLY by colour: the base rule
// is `.active-board { border-color: #fbbf24; }` (amber-400) on a board whose
// border otherwise matches every other mini board. In forced-colors mode
// (Windows High Contrast) the browser overrides every border-color with a
// system colour, so the amber distinction vanishes and the player can no
// longer tell at a glance which mini board they have been sent to (the
// non-active boards' 50% opacity remains, but a claimed board is neither
// active nor dimmed, so colour was the only positive marker of the active
// one). The print stylesheet already restates the state as a 3px amber-700
// border; the forced-colors block must restate it as a system Highlight
// outline, which forced-colors mode always honours (the pattern the
// winning-cell run established).
const FILE = 'tic-tac-ultimate.html';

function forcedColorsBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media (forced-colors: active)');
    assert.ok(start >= 0, file + ': @media (forced-colors: active) block missing');
    const end = html.indexOf('\n        }', start);
    assert.ok(end > start, file + ': forced-colors block not closed as expected');
    return html.slice(start, end);
}

describe('Game page forced-colors stylesheet — Ultimate active board', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('Ultimate is a catalog game page', function() {
        assert.ok(gameFiles.includes(FILE), FILE + ' must be a catalog game page');
    });

    it('forced-colors keeps the active board visible with a Highlight outline', function() {
        const block = forcedColorsBlock(FILE);
        assert.ok(/\.active-board\s*\{\s*outline:\s*3px solid Highlight\s*!important;/.test(block),
            FILE + ': forced-colors must give .active-board a Highlight outline');
        assert.ok(/\.active-board\s*\{[^}]*outline-offset:\s*2px/.test(block),
            FILE + ': forced-colors .active-board outline-offset must be 2px');
    });

    it('the active-board state really is border-color only in the base rule', function() {
        const html = fs.readFileSync(path.join(root, FILE), 'utf8');
        assert.ok(/\.active-board\s*\{\s*border-color:\s*#fbbf24;\s*\}/.test(html),
            FILE + ': base .active-board rule must be the amber border-color only');
        assert.ok(/classList\.add\('active-board'\)/.test(html),
            FILE + ': script must add .active-board to the playable mini board');
    });
});
