const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// No page set -webkit-touch-callout (0/61 game pages, 0 in style.css), so
// on iOS Safari a long-press on a board cell or card opened the system
// callout (Copy / Look Up) mid-game, interrupting play. Every game page
// now carries -webkit-touch-callout: none on its html rule, alongside the
// tap-highlight / text-size-adjust / overscroll declarations, and
// style.css carries the same declaration for index.html/404.html.
describe('Game page touch-callout stylesheet', function() {
    it('the catalog links 61 game pages', function() {
        assert.strictEqual(gameFiles.length, 61, 'expected 61 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one touch-callout rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/-webkit-touch-callout: none;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one touch-callout rule, got ' + count);
        }
    });

    it('every game page sets touch-callout on the html root rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const block = html.match(/html \{[^}]*-webkit-touch-callout: none;[^}]*\}/);
            assert.ok(block, file + ': -webkit-touch-callout: none must sit on the html rule');
            assert.ok(block[0].includes('-webkit-tap-highlight-color: transparent;'),
                file + ': html rule must keep the tap-highlight declaration');
            assert.ok(block[0].includes('overscroll-behavior: none;'),
                file + ': html rule must keep the overscroll declaration');
        }
    });

    it('style.css carries the matching rule for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/-webkit-touch-callout: none;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one touch-callout rule, got ' + count);
        const block = css.match(/html \{[^}]*-webkit-touch-callout: none;[^}]*\}/);
        assert.ok(block, 'style.css: -webkit-touch-callout: none must sit on the html rule');
    });

    it('index.html and 404.html link the stylesheet that carries the rule', function() {
        for (const file of ['index.html', '404.html']) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('href="style.css"'), file + ': must link style.css');
            assert.ok(!html.includes('-webkit-touch-callout'),
                file + ': must inherit touch-callout from style.css, not duplicate it inline');
        }
    });
});
