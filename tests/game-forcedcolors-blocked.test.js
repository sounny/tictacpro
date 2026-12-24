const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Six variants mark a blocked or special cell state with a class whose
// meaning is carried by its background and text colours against the dark
// board: Ban's banned cells (dark red fill), Freeze's frozen cells
// (grey-400 snowflake), Shrink's locked ring (near-black fill), Eclipse's
// shadowed corners (dark gradient — no glyph at all), Stealth's hidden
// mark (violet on violet-950) and Siege's walls (grey fill). In
// forced-colors mode (Windows High Contrast) the browser overrides every
// background and text colour with system colours, so those distinctions
// vanish — a player could not tell a banned, frozen, locked, shadowed,
// hidden or walled cell from a playable one. Each page's forced-colors
// block must therefore give the same state a system Highlight outline,
// which forced-colors mode always honours (the pattern the winning-cell
// and shadow-only runs established). Eclipse's shadowed corners take a
// dashed outline, mirroring the dashed border its print rule uses, so
// the shadow reads as temporary rather than permanent.
const blockedStates = [
    {
        file: 'tic-tac-ban.html',
        selector: '.cell.banned',
        style: 'solid',
        baseRule: /\.cell\.banned\s*\{\s*background-color:\s*#450a0a/,
        baseLabel: 'Ban banned cells are a dark red background',
    },
    {
        file: 'tic-tac-freeze.html',
        selector: '.cell.frozen',
        style: 'solid',
        baseRule: /\.cell\.frozen\s*\{\s*color:\s*#9ca3af/,
        baseLabel: 'Freeze frozen cells are a grey-400 colour',
    },
    {
        file: 'tic-tac-shrink.html',
        selector: '.cell.locked',
        style: 'solid',
        baseRule: /\.cell\.locked\s*\{\s*background-color:\s*#0f172a/,
        baseLabel: 'Shrink locked cells are a near-black background',
    },
    {
        file: 'tic-tac-eclipse.html',
        selector: '.cell.shadowed',
        style: 'dashed',
        baseRule: /\.cell\.shadowed\s*\{\s*background:\s*linear-gradient/,
        baseLabel: 'Eclipse shadowed corners are a dark gradient background',
    },
    {
        file: 'tic-tac-stealth.html',
        selector: '.cell.stealth',
        style: 'solid',
        baseRule: /\.cell\.stealth\s*\{\s*color:\s*#a78bfa[^}]*background-color:\s*#2e1065/,
        baseLabel: 'Stealth hidden marks are violet on violet-950',
    },
    {
        file: 'tic-tac-siege.html',
        selector: '.cell.wall',
        style: 'solid',
        baseRule: /\.cell\.wall\s*\{\s*background-color:\s*#4b5563/,
        baseLabel: 'Siege walls are a grey background',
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

describe('Game page forced-colors stylesheet — background-carried cell states', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('forced-colors keeps each background-carried state visible with a Highlight outline', function() {
        for (const state of blockedStates) {
            assert.ok(gameFiles.includes(state.file), state.file + ' must be a catalog game page');
            const block = forcedColorsBlock(state.file);
            const rule = new RegExp(state.selector.replace(/\./g, '\\.') + '\\s*\\{[^}]*outline:\\s*3px ' + state.style + ' Highlight\\s*!important');
            assert.ok(rule.test(block),
                state.file + ': forced-colors must give ' + state.selector + ' a 3px ' + state.style + ' Highlight outline');
            const offset = new RegExp(state.selector.replace(/\./g, '\\.') + '\\s*\\{[^}]*outline-offset:\\s*\\-3px');
            assert.ok(offset.test(block),
                state.file + ': forced-colors ' + state.selector + ' outline-offset must be -3px');
        }
    });

    it('the state outline comes after the winning-cell rule so it wins on a winning blocked cell', function() {
        for (const state of blockedStates) {
            const block = forcedColorsBlock(state.file);
            const winning = block.indexOf('.bg-yellow-400');
            const stateIdx = block.indexOf(state.selector);
            assert.ok(winning >= 0, state.file + ': winning-cell forced-colors rule missing');
            assert.ok(stateIdx > winning, state.file + ': cell-state outline must follow the winning-cell rule');
        }
    });

    it('the states the forced-colors rules target really are background/colour-carried', function() {
        for (const state of blockedStates) {
            const html = fs.readFileSync(path.join(root, state.file), 'utf8');
            assert.ok(state.baseRule.test(html), state.file + ': ' + state.baseLabel);
        }
    });
});
