const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const root = path.resolve(__dirname, '..');
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const gameFiles = [...new Set([...indexHtml.matchAll(/href="([^"]+\.html)"/g)].map((m) => m[1]))];
const html = fs.readFileSync(path.join(root, 'tic-tac-tsunami.html'), 'utf8');

// Tic Tac Tsunami's wave warning (#waveWarning) is shown and hidden by
// opacity alone: the base rule sets opacity 0 and .warning-active raises
// it to 1 on the move before a wave (moveCount % 3 === 2), and the wave
// itself (moveCount % 3 === 0) removes the class again. Opacity does not
// remove an element from the accessibility tree, so a screen reader
// could read "Incoming Tsunami!" at any time — including when no wave
// was coming — and was never told when the warning actually appeared.
// The warning is a live region now: it carries aria-live="polite" and
// aria-hidden="true" exactly while it is invisible, following the
// auxiliary live-region pattern the Wind/Chaos/Eclipse run established
// (their #windInfo/#boardSizeIndicator/#eclipseBadge all announce via
// aria-live); the class toggles and the aria-hidden toggles happen in
// the same statements so the two can never drift apart.
describe('Tic Tac Tsunami — wave warning live region', function() {
    this.timeout(10000);
    let dom;
    let window;
    let document;

    beforeEach(async function() {
        dom = new JSDOM(html, {
            runScripts: 'dangerously',
            pretendToBeVisual: true
        });
        window = dom.window;
        document = window.document;
        window.scrollTo = () => {};
        // Pin the wave direction: Math.random() 0 picks 'North'.
        window.Math.random = () => 0;
        await new Promise(resolve => {
            if (document.readyState === 'complete') resolve();
            else window.addEventListener('load', resolve);
        });
        document.getElementById('vsPlayer').click();
        await new Promise(resolve => setTimeout(resolve, 50));
    });

    afterEach(function() {
        dom.window.close();
    });

    function warning() {
        return document.getElementById('waveWarning');
    }

    function cells() {
        return document.querySelectorAll('.cell');
    }

    it('the catalog links 55 game pages', function() {
        assert.strictEqual(gameFiles.length, 55, 'expected 55 game pages, got ' + gameFiles.length);
    });

    it('the warning is a polite live region', function() {
        assert.strictEqual(warning().getAttribute('aria-live'), 'polite');
    });

    it('the warning starts hidden from assistive tech, matching its opacity 0', function() {
        assert.strictEqual(warning().getAttribute('aria-hidden'), 'true');
        assert.strictEqual(warning().classList.contains('warning-active'), false);
    });

    it('one move does not show the warning yet', async function() {
        cells()[5].click();
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.strictEqual(warning().classList.contains('warning-active'), false);
        assert.strictEqual(warning().getAttribute('aria-hidden'), 'true');
    });

    it('the second move shows the warning and exposes it to assistive tech', async function() {
        cells()[5].click();   // X, move 1
        cells()[10].click();  // O, move 2: moveCount % 3 === 2
        await new Promise(resolve => setTimeout(resolve, 20));
        assert.strictEqual(warning().classList.contains('warning-active'), true);
        assert.strictEqual(warning().hasAttribute('aria-hidden'), false);
    });

    it('the wave itself hides the warning from assistive tech again', async function() {
        this.timeout(10000);
        cells()[5].click();
        cells()[10].click();
        cells()[14].click();  // X, move 3 triggers the tsunami
        await new Promise(resolve => setTimeout(resolve, 900));
        assert.strictEqual(warning().classList.contains('warning-active'), false);
        assert.strictEqual(warning().getAttribute('aria-hidden'), 'true');
    });

    it('reset while the warning is showing hides it from assistive tech', async function() {
        cells()[5].click();
        cells()[10].click();
        assert.strictEqual(warning().hasAttribute('aria-hidden'), false);
        document.getElementById('resetButton').click();
        await new Promise(resolve => setTimeout(resolve, 50));
        assert.strictEqual(warning().classList.contains('warning-active'), false);
        assert.strictEqual(warning().getAttribute('aria-hidden'), 'true');
    });

    it('no other game page has a wave warning', function() {
        for (const file of gameFiles) {
            if (file === 'tic-tac-tsunami.html') continue;
            const page = fs.readFileSync(path.join(root, file), 'utf8');
            assert.ok(!page.includes('waveWarning'), file + ': unexpected waveWarning element');
        }
    });
});
