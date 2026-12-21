const test = require('node:test');
const assert = require('node:assert/strict');
const { jsPDF } = require('jspdf');

const {
    QUOTES_BY_DURATION,
    normalizeDuration,
    pickQuote,
    formatQuote,
    createTrackerPDF
} = require('../script.js');

test('normalizeDuration maps values to valid quote buckets', () => {
    assert.equal(normalizeDuration(30), '30');
    assert.equal(normalizeDuration('30'), '30');
    assert.equal(normalizeDuration(60), '60');
    assert.equal(normalizeDuration(90), '90');
    assert.equal(normalizeDuration(45), '30');
    assert.equal(normalizeDuration(75), '60');
    assert.equal(normalizeDuration(120), '90');
    assert.equal(normalizeDuration(undefined), '90');
    assert.equal(normalizeDuration('not-a-number'), '90');
});

test('quote bank has at most 10 real quotes per duration', () => {
    for (const duration of ['30', '60', '90']) {
        const pool = QUOTES_BY_DURATION[duration];
        assert.ok(Array.isArray(pool));
        assert.ok(pool.length > 0 && pool.length <= 10);
        for (const quote of pool) {
            assert.equal(typeof quote.text, 'string');
            assert.ok(quote.text.length > 0);
            assert.equal(typeof quote.author, 'string');
            assert.ok(quote.author.length > 0);
        }
    }
});

test('each duration selects from its own pool', () => {
    for (const duration of ['30', '60', '90']) {
        const pool = QUOTES_BY_DURATION[duration];
        for (let i = 0; i < 50; i++) {
            const quote = pickQuote(duration);
            assert.ok(pool.includes(quote), `quote from ${duration} pool`);
        }
    }
});

test('deterministic quoteSeed always selects the same quote', () => {
    const first = pickQuote(60, { quoteSeed: 'habitforge-test' });
    const second = pickQuote(60, { quoteSeed: 'habitforge-test' });
    assert.deepEqual(first, second);
    assert.ok(QUOTES_BY_DURATION['60'].includes(first));
});

test('missing or empty quote pools never throw', () => {
    assert.doesNotThrow(() => pickQuote(30, { quotesByDuration: {} }));
    assert.equal(pickQuote(30, { quotesByDuration: {} }), null);
    assert.equal(pickQuote(60, { quotesByDuration: { '60': [] } }), null);
    assert.equal(pickQuote(90, { quotesByDuration: { '90': null } }), null);
    assert.equal(pickQuote('unexpected', { quotesByDuration: {} }), null);
});

test('formatQuote renders curly quotes and em dash', () => {
    const quote = { text: 'Well begun is half done.', author: 'Aristotle' };
    assert.equal(formatQuote(quote), '\u201CWell begun is half done.\u201D \u2014 Aristotle');
});

function pageCount(doc) {
    return doc.internal.getNumberOfPages();
}

for (const totalDays of [30, 60, 90]) {
    test(`PDF stays on one page for a ${totalDays}-day goal`, () => {
        const doc = createTrackerPDF({
            goal: 'Read 30 minutes',
            formattedDate: 'December 21, 2025',
            totalDays,
            pageSize: 'letter',
            quoteSeed: 42,
            jsPDFImpl: jsPDF
        });
        assert.equal(pageCount(doc), 1);
    });
}

test('PDF stays on one page with non-ASCII goal for every duration', () => {
    for (const totalDays of [30, 60, 90]) {
        const doc = createTrackerPDF({
            goal: '¿Hablas español?',
            formattedDate: 'December 21, 2025',
            totalDays,
            pageSize: 'a4',
            quoteSeed: 7,
            jsPDFImpl: jsPDF
        });
        assert.equal(pageCount(doc), 1);
    }
});

test('includeQuote false still renders one page', () => {
    const doc = createTrackerPDF({
        goal: 'Workout',
        formattedDate: 'December 21, 2025',
        totalDays: 90,
        pageSize: 'letter',
        includeQuote: false,
        jsPDFImpl: jsPDF
    });
    assert.equal(pageCount(doc), 1);
});
