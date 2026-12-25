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
    it('the catalog links 56 game pages', function() {
        assert.strictEqual(gameFiles.length, 56, 'expected 56 game pages, got ' + gameFiles.length);
    });

    it('the Game Variations intro states the true count', function() {
        const match = readme.match(/Here are the (\d+) Tic Tac Toe variations currently available/);
        assert.ok(match, 'README must carry the Game Variations intro line');
        assert.strictEqual(Number(match[1]), gameFiles.length,
            'intro count ' + match[1] + ' must equal the ' + gameFiles.length + ' catalog games');
    });

    it('the README documents upvotes and does not claim the site uses no storage', function() {
        // Upvotes (2026-12-24) persist one vote per game in
        // localStorage under ttp-upvotes-v1 — the site's one storage
        // exception. The README previously said the site "uses no
        // storage or cookies anywhere", which became false then.
        assert.ok(!/uses no storage/.test(readme),
            'README must not claim the site uses no storage: upvotes use localStorage');
        assert.ok(readme.includes('Most upvoted'),
            'README must mention the Most upvoted sort');
        assert.ok(readme.includes('Upvote button'),
            'README must mention the per-card Upvote button');
        assert.ok(readme.includes('ttp-upvotes-v1'),
            'README must name the upvotes localStorage key');
        assert.ok(/no cookies/.test(readme),
            'README must still state the site uses no cookies');
        assert.ok(/Favorites are kept in memory for the visit only/.test(readme),
            'README must still state favorites are in-memory only');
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
