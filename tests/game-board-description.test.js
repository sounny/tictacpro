const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');

// Every game page shows a short rules description under its heading, but
// until this run nothing linked it to the board programmatically: a
// screen-reader user tabbing into the board heard only "Game board" and
// had to hunt back up the page for how this variant differs. Now the
// description paragraph carries id="gameDescription" and every board
// group (all three layer boards on 3D) points at it with
// aria-describedby, so the variant's rules are announced with the board.
//
// Siege and Tsunami are the only exceptions: they have no description
// paragraph — their rules live in a "How to Play" modal dialog — so
// their boards carry no describedby (pointing at hidden modal content
// would be worse). The last test pins that exception shut.
const EXCEPTIONS = ['tic-tac-siege.html', 'tic-tac-tsunami.html'];

const gameFiles = fs.readdirSync(root)
    .filter(name => name.endsWith('.html') && name !== 'index.html' && name !== '404.html')
    .sort();

function read(file) {
    return fs.readFileSync(path.join(root, file), 'utf8');
}

function boardTags(html) {
    return html.match(/<[a-zA-Z][^>]*?aria-label="Game board[^"]*"[^>]*?>/gs) || [];
}

describe('Game board aria-describedby — variant rules linked to the board', function() {
    it('the collection still has 58 variants, with exactly the two documented exceptions', function() {
        assert.strictEqual(gameFiles.length, 58);
        for (const file of EXCEPTIONS) assert.ok(gameFiles.includes(file), file + ' must exist');
    });

    it('every non-exception game page has exactly one #gameDescription paragraph with real rules text', function() {
        for (const file of gameFiles) {
            if (EXCEPTIONS.includes(file)) continue;
            const html = read(file);
            const tags = html.match(/<p\b[^>]*\bid="gameDescription"[^>]*>/g) || [];
            assert.strictEqual(tags.length, 1, file + ': expected exactly one #gameDescription paragraph');
            assert.ok(!/role="status"/.test(tags[0]), file + ': #gameDescription must not be the status line');
            const start = html.indexOf(tags[0]) + tags[0].length;
            const text = html.slice(start, html.indexOf('</p>', start)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
            assert.ok(text.length >= 30, file + ': description text too short: "' + text + '"');
            // The description sits under the heading, before the board.
            assert.ok(html.indexOf(tags[0]) > html.indexOf('</h1>'), file + ': description must follow the heading');
            assert.ok(html.indexOf(tags[0]) < html.indexOf('aria-label="Game board'), file + ': description must precede the board');
        }
    });

    it('every board group on those pages carries aria-describedby="gameDescription"', function() {
        let boards = 0;
        for (const file of gameFiles) {
            if (EXCEPTIONS.includes(file)) continue;
            const tags = boardTags(read(file));
            assert.ok(tags.length >= 1, file + ': no board group found');
            for (const tag of tags) {
                boards++;
                assert.ok(/role="group"/.test(tag), file + ': board must keep role="group": ' + tag.slice(0, 80));
                assert.ok(tag.includes('aria-describedby="gameDescription"'),
                    file + ': board group must be described by #gameDescription: ' + tag.slice(0, 80));
            }
        }
        // 55 single-board pages plus 3D's three layer boards.
        assert.strictEqual(boards, 58);
    });

    it('no page references a #gameDescription it does not define, and no id is duplicated', function() {
        for (const file of gameFiles) {
            const html = read(file);
            const defined = (html.match(/\bid="gameDescription"/g) || []).length;
            const referenced = (html.match(/aria-describedby="gameDescription"/g) || []).length;
            if (referenced > 0) assert.strictEqual(defined, 1, file + ': referenced but not defined exactly once');
            if (defined > 0) assert.ok(referenced > 0, file + ': defined but never referenced');
        }
    });

    it('Siege and Tsunami stay exceptions: no description paragraph, rules in a labelled modal instead', function() {
        for (const file of EXCEPTIONS) {
            const html = read(file);
            assert.ok(!html.includes('id="gameDescription"'), file + ': must not gain a #gameDescription');
            assert.ok(!html.includes('aria-describedby="gameDescription"'), file + ': board must not point at a missing description');
            assert.ok(html.includes('id="rulesModal"'), file + ': rules modal missing');
            assert.ok(html.includes('aria-labelledby="rulesTitle"'), file + ': rules modal must stay labelled');
            assert.ok(html.includes('id="showRules"'), file + ': How to Play button missing');
            const tags = boardTags(html);
            assert.strictEqual(tags.length, 1, file + ': expected its single board group');
            assert.ok(/role="group"/.test(tags[0]), file + ': board must keep role="group"');
        }
    });
});
