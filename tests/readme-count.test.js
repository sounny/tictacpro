const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// The catalog guard only checked that the README mentions "54" somewhere,
// and the About prose does — so when Loot became variant 54, the Game
// Variations intro line kept saying "53 variations" and no test noticed.
// Every variant count the README states must equal the real catalog size.
describe('README variant counts', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('the Game Variations intro states the true count', function() {
        const match = readme.match(/Here are the (\d+) Tic Tac Toe variations currently available/);
        assert.ok(match, 'README must carry the Game Variations intro line');
        assert.strictEqual(Number(match[1]), gameFiles.length,
            'intro count ' + match[1] + ' must equal the ' + gameFiles.length + ' catalog games');
    });

    it('no stale variant count survives anywhere in the README', function() {
        assert.ok(!/\b53 (Tic Tac Toe variations|variants)\b/.test(readme),
            'README must not state a stale 53-variant count');
        const entries = readme.split('## Game Variations')[1].split(/\n## /)[0]
            .match(/^\* {3}\*\*/gm) || [];
        assert.strictEqual(entries.length, gameFiles.length,
            'Game Variations list must contain exactly one entry per catalog game');
    });
});
