const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

function metaContent(html, attr, name) {
    const match = html.match(new RegExp('<meta ' + attr + '="' + name + '" content="([^"]*)"'));
    return match ? match[1] : null;
}

// The README counts got a guard (readme-count.test.js) after Loot, but the
// catalog page's own description did not: when Stack became variant 55,
// its numberOfItems, keywords and image alt all moved to 55 while the
// description kept saying "54 tic tac toe game variants" in all four
// places it appears (meta, Open Graph, Twitter, JSON-LD). Every count the
// description states must agree with the real catalog size.
describe('Catalog description variant count', function() {
    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('the meta description states the true variant count', function() {
        const description = metaContent(indexHtml, 'name', 'description');
        assert.ok(description, 'index.html must carry a meta description');
        const match = description.match(/collection of (\d+) tic tac toe game variants/);
        assert.ok(match, 'meta description must state a variant count');
        assert.strictEqual(Number(match[1]), gameFiles.length,
            'description count ' + match[1] + ' must equal the ' + gameFiles.length + ' catalog games');
    });

    it('the named games plus the "more twists" count add up to the total', function() {
        const description = metaContent(indexHtml, 'name', 'description');
        const match = description.match(/collection of (\d+) tic tac toe game variants\. Play (.+?) and (\d+) more twists/);
        assert.ok(match, 'meta description must name example games and a "more twists" count');
        const named = match[2].split(/,\s*|\s+and\s+/).filter(Boolean);
        assert.strictEqual(named.length + Number(match[3]), Number(match[1]),
            named.length + ' named + ' + match[3] + ' more must equal the stated ' + match[1] + ' variants');
    });

    it('og, twitter and JSON-LD descriptions match the meta description', function() {
        const description = metaContent(indexHtml, 'name', 'description');
        assert.strictEqual(metaContent(indexHtml, 'property', 'og:description'), description,
            'og:description must equal the meta description');
        assert.strictEqual(metaContent(indexHtml, 'name', 'twitter:description'), description,
            'twitter:description must equal the meta description');
        const ld = JSON.parse(indexHtml.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
        assert.strictEqual(ld.description, description,
            'JSON-LD description must equal the meta description');
        assert.strictEqual(ld.mainEntity.numberOfItems, gameFiles.length,
            'JSON-LD numberOfItems must equal the catalog size');
    });
});
