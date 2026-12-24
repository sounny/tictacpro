const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

// Three board-level print gaps left by the earlier print runs, whose rules
// only darkened cell text/fills and Tailwind accent classes:
// - Ultimate marks the playable mini board only with an amber-400 border
//   colour (.active-board, #fbbf24 — near-invisible on white) and fades
//   every other mini board to half opacity (.disabled-board), so a printed
//   Ultimate board would show all its marks washed out and would not show
//   which mini board is in play.
// - Quantum marks the first cell of a pair being placed with Tailwind's
//   yellow-400 ring (.ring-yellow-400), a pale box-shadow ring that
//   vanishes on white paper.
// - Tsunami's wave warning gets its sky-400 colour (#38bdf8) from an ID
//   rule (#waveWarning), not from the .text-sky-400 utility the accent
//   print rule darkens, so the warning prints at roughly 2:1 on white.
// Each page's print block must restyle its own board state dark/full.
const boardRules = [
    ['tic-tac-ultimate.html', '.active-board', /main \.active-board\s*\{[^}]*border:\s*3px solid #b45309\s*!important/],
    ['tic-tac-ultimate.html', '.disabled-board', /main \.disabled-board\s*\{[^}]*opacity:\s*1\s*!important/],
    ['tic-tac-quantum.html', '.ring-yellow-400', /main \.ring-yellow-400\s*\{[^}]*outline:\s*3px solid #a16207\s*!important/],
    ['tic-tac-tsunami.html', '#waveWarning', /main #waveWarning\s*\{[^}]*color:\s*#0369a1\s*!important/],
];

function printBlock(file) {
    const html = fs.readFileSync(path.join(root, file), 'utf8');
    const start = html.indexOf('@media print');
    assert.ok(start >= 0, file + ': @media print block missing');
    const next = html.indexOf('@media', start + 1);
    return html.slice(start, next > start ? next : undefined);
}

describe('Game page print stylesheet — board-level states', function() {
    it('print darkens the Ultimate active-board border and restores disabled boards to full opacity', function() {
        for (const [file, , re] of boardRules.slice(0, 2)) {
            assert.ok(re.test(printBlock(file)), file + ': print must restyle its board state');
        }
    });

    it('print darkens the Quantum pair-selection ring', function() {
        const [, , re] = boardRules[2];
        assert.ok(re.test(printBlock('tic-tac-quantum.html')), 'Quantum: print must darken .ring-yellow-400');
    });

    it('print darkens the Tsunami wave warning, whose colour comes from an ID rule', function() {
        const [, , re] = boardRules[3];
        assert.ok(re.test(printBlock('tic-tac-tsunami.html')), 'Tsunami: print must darken #waveWarning');
    });

    it('the board-state rules come after the generic white-cell rule so they win the cascade', function() {
        for (const file of ['tic-tac-ultimate.html', 'tic-tac-quantum.html', 'tic-tac-tsunami.html']) {
            const block = printBlock(file);
            const generic = block.indexOf('main .cell,');
            assert.ok(generic >= 0, file + ': generic print cell rule missing');
            const stateIdx = block.search(/main (\.active-board|#waveWarning|\.ring-yellow-400)/);
            assert.ok(stateIdx > generic, file + ': board-state print rule must follow the generic cell rule');
        }
    });

    it('the board-state classes and IDs the print rules target really exist on those pages', function() {
        for (const [file, sel] of boardRules) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes(sel), file + ': expected ' + sel + ' to exist');
        }
        // The on-screen colours being corrected are the pale ones named above.
        assert.ok(fs.readFileSync(path.join(root, 'tic-tac-ultimate.html'), 'utf8').includes('.active-board { border-color: #fbbf24; }'));
        assert.ok(fs.readFileSync(path.join(root, 'tic-tac-ultimate.html'), 'utf8').includes('.disabled-board { opacity: 0.5; }'));
        assert.ok(fs.readFileSync(path.join(root, 'tic-tac-tsunami.html'), 'utf8').includes('color: #38bdf8;'));
        assert.ok(fs.readFileSync(path.join(root, 'tic-tac-quantum.html'), 'utf8').includes("'ring-yellow-400'"));
    });
});
