const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];

// Mobile browsers add two pieces of tap behaviour the games never asked
// for: a grey tap-highlight flash on every cell press in mobile WebKit,
// and automatic text inflation (text-size-adjust) that can rescale the
// board labels when a phone rotates. No page set either property
// (0/60 game pages, 0 in style.css). Every game page now carries an
// html rule that turns the tap highlight off and pins text sizing at
// 100% (both the -webkit- prefixed and the standard property), and
// style.css carries the same rule for index.html/404.html. The same
// audit found Tic Tac Decay was the only game page whose body rule
// lacked touch-action: manipulation (the double-tap-zoom guard every
// other game has); it has it now, and style.css's body has it too.
describe('Game page mobile tap stylesheet', function() {
    it('the catalog links 60 game pages', function() {
        assert.strictEqual(gameFiles.length, 60, 'expected 60 game pages, got ' + gameFiles.length);
    });

    it('every game page carries exactly one tap-highlight rule', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            const count = (html.match(/-webkit-tap-highlight-color: transparent;/g) || []).length;
            assert.strictEqual(count, 1, file + ': expected exactly one tap-highlight rule, got ' + count);
        }
    });

    it('every game page pins text-size-adjust at 100%, prefixed and standard', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(html.includes('-webkit-text-size-adjust: 100%;'),
                file + ': must include -webkit-text-size-adjust: 100%');
            assert.ok(html.includes('text-size-adjust: 100%;'),
                file + ': must include text-size-adjust: 100%');
        }
    });

    it('every game page body guards against double-tap zoom', function() {
        for (const file of gameFiles) {
            const html = fs.readFileSync(path.join(root, file), 'utf8');
            // Spaced in most pages, minified (touch-action:manipulation)
            // in Trio and Twin.
            assert.ok(/touch-action:\s*manipulation/.test(html),
                file + ': body must include touch-action: manipulation');
        }
    });

    it('style.css carries the matching rules for the catalog and 404 pages', function() {
        const css = fs.readFileSync(path.join(root, 'style.css'), 'utf8');
        const count = (css.match(/-webkit-tap-highlight-color: transparent;/g) || []).length;
        assert.strictEqual(count, 1, 'style.css: expected exactly one tap-highlight rule, got ' + count);
        assert.ok(css.includes('-webkit-text-size-adjust: 100%;'),
            'style.css: must include -webkit-text-size-adjust: 100%');
        assert.ok(css.includes('text-size-adjust: 100%;'),
            'style.css: must include text-size-adjust: 100%');
        assert.ok(css.includes('touch-action: manipulation;'),
            'style.css: body must include touch-action: manipulation');
    });
});
