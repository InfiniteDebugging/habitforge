// HabitForge PDF generator module.
// Works in the browser (window.jspdf / DOM) and in Node.js (for tests).

const QUOTES_BY_DURATION = Object.freeze({
    '30': Object.freeze([
        { text: 'The secret of getting ahead is getting started.', author: 'Mark Twain' },
        { text: 'Success is the sum of small efforts, repeated day in and day out.', author: 'Robert Collier' },
        { text: 'Well begun is half done.', author: 'Aristotle' },
        { text: 'It always seems impossible until it is done.', author: 'Nelson Mandela' },
        { text: 'Start where you are. Use what you have. Do what you can.', author: 'Arthur Ashe' },
        { text: 'Action is the foundational key to all success.', author: 'Pablo Picasso' },
        { text: 'Do not wait to strike till the iron is hot; but make it hot by striking.', author: 'William Butler Yeats' },
        { text: 'A journey of a thousand miles begins with a single step.', author: 'Lao Tzu' },
        { text: "You don't have to see the whole staircase, just take the first step.", author: 'Martin Luther King Jr.' },
        { text: 'The best time to plant a tree was 20 years ago. The second best time is now.', author: 'Chinese Proverb' }
    ].map(Object.freeze)),
    '60': Object.freeze([
        { text: 'Chains of habit are too light to be felt until they are too heavy to be broken.', author: 'Warren Buffett' },
        { text: "First forget inspiration. Habit is more dependable. Habit will sustain you whether you're inspired or not.", author: 'Octavia E. Butler' },
        { text: 'Motivation is what gets you started. Habit is what keeps you going.', author: 'Jim Ryun' },
        { text: 'Consistency is the true foundation of trust. Either keep your promises or do not make them.', author: 'Roy T. Bennett' },
        { text: 'Energy and persistence conquer all things.', author: 'Benjamin Franklin' },
        { text: 'Perseverance is not a long race; it is many short races one after the other.', author: 'Walter Elliot' },
        { text: 'Little drops of water make a mighty ocean.', author: 'Julia Carney' },
        { text: 'What we do now echoes in eternity.', author: 'Marcus Aurelius' },
        { text: 'Discipline is the bridge between goals and accomplishment.', author: 'Jim Rohn' },
        { text: 'Fall seven times, stand up eight.', author: 'Japanese Proverb' }
    ].map(Object.freeze)),
    '90': Object.freeze([
        { text: 'We are what we repeatedly do. Excellence, then, is not an act, but a habit.', author: 'Will Durant' },
        { text: 'You do not rise to the level of your goals. You fall to the level of your systems.', author: 'James Clear' },
        { text: 'Every action you take is a vote for the type of person you wish to become.', author: 'James Clear' },
        { text: 'Missing once is an accident. Missing twice is the start of a new habit.', author: 'James Clear' },
        { text: 'It is not what we do once in a while that shapes our lives. It is what we do consistently.', author: 'Tony Robbins' },
        { text: 'Small disciplines repeated with consistency every day lead to great achievements gained slowly over time.', author: 'John C. Maxwell' },
        { text: 'A year from now you may wish you had started today.', author: 'Karen Lamb' },
        { text: 'Quality is not an act, it is a habit.', author: 'Aristotle' },
        { text: 'Character cannot be developed in ease and quiet. Only through experience of trial and suffering can the soul be strengthened.', author: 'Helen Keller' },
        { text: 'Long-term consistency trumps short-term intensity.', author: 'Bruce Lee' }
    ].map(Object.freeze))
});

/**
 * Normalize arbitrary duration input to a valid quote bucket: '30' | '60' | '90'.
 * Unexpected numeric values fall back to the closest bucket; invalid input defaults to '90'.
 */
function normalizeDuration(duration) {
    const days = parseInt(duration, 10);
    if (!Number.isFinite(days)) return '90';
    if (days <= 45) return '30';
    if (days <= 75) return '60';
    return '90';
}

function hashSeed(seed) {
    const str = String(seed);
    let hash = 2166136261;
    for (let i = 0; i < str.length; i++) {
        hash ^= str.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

function mulberry32(seed) {
    let a = seed >>> 0;
    return function random() {
        a |= 0;
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

/**
 * Pick a quote from the pool for the duration.
 * Returns null when the pool is missing/empty instead of throwing.
 * Options:
 *   quoteSeed   - deterministic seed (number or string) for repeatable selection
 *   random      - custom RNG returning [0, 1), useful for tests
 *   quotesByDuration - optional override bank (useful for testing missing/empty pools)
 */
function pickQuote(duration, options = {}) {
    const bucket = normalizeDuration(duration);
    const bank = options.quotesByDuration || QUOTES_BY_DURATION;
    const pool = bank && bank[bucket];
    if (!Array.isArray(pool) || pool.length === 0) return null;

    let value;
    if (typeof options.random === 'function') {
        value = options.random();
    } else if (options.quoteSeed !== undefined && options.quoteSeed !== null) {
        value = mulberry32(hashSeed(options.quoteSeed))();
    } else {
        value = Math.random();
    }

    if (!Number.isFinite(value)) value = 0;
    const normalized = Math.min(Math.max(value, 0), 0.999999999999);
    return pool[Math.floor(normalized * pool.length)];
}

function formatQuote(quote) {
    if (!quote) return '';
    return `\u201C${quote.text}\u201D \u2014 ${quote.author}`;
}

/**
 * Fit a quote into at most two lines above the instructions.
 * Shrinks the font first, then falls back to an ellipsis if still too long.
 */
function fitQuote(doc, quoteText, maxWidth, maxLines = 2) {
    const fontSizes = [9.5, 9, 8.5, 8, 7.5];
    doc.setFont('Helvetica', 'italic');

    let lines = [];
    let fontSize = fontSizes[fontSizes.length - 1];

    for (const size of fontSizes) {
        fontSize = size;
        doc.setFontSize(fontSize);
        lines = doc.splitTextToSize(quoteText, maxWidth);
        if (lines.length <= maxLines) break;
    }

    if (lines.length > maxLines) {
        lines = lines.slice(0, maxLines);
        const last = lines[maxLines - 1];
        lines[maxLines - 1] = last.length > 1 ? `${last.slice(0, -1).trimEnd()}\u2026` : '\u2026';
    }

    return { lines, fontSize };
}

function getDefaultLogoDataUrl() {
    try {
        if (typeof require === 'function' && typeof __dirname !== 'undefined') {
            const fs = require('fs');
            const path = require('path');
            const logoPath = path.join(__dirname, 'logo.png');
            return `data:image/png;base64,${fs.readFileSync(logoPath).toString('base64')}`;
        }
    } catch (error) {
        // Logo is optional; fall back to a text-only header.
    }
    return null;
}

async function loadLogoDataUrl() {
    try {
        const response = await fetch('logo.png');
        if (!response.ok) return null;
        const blob = await response.blob();
        return await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(blob);
        });
    } catch (error) {
        return null;
    }
}

function getJsPDFImpl(jsPDFImpl) {
    if (jsPDFImpl) return jsPDFImpl;
    if (typeof window !== 'undefined' && window.jspdf && window.jspdf.jsPDF) {
        return window.jspdf.jsPDF;
    }
    if (typeof require === 'function') {
        const jspdf = require('jspdf');
        return jspdf.jsPDF || jspdf;
    }
    throw new Error('jsPDF is not available.');
}

/**
 * Render the printable HabitForge sheet and return the jsPDF document.
 * Options: goal, formattedDate, totalDays, pageSize, includeQuote, quoteSeed,
 *          includeLogo, logoDataUrl, jsPDFImpl
 */
function createTrackerPDF({
    goal,
    formattedDate,
    totalDays,
    pageSize = 'a4',
    includeQuote = true,
    quoteSeed,
    includeLogo = true,
    logoDataUrl,
    jsPDFImpl
} = {}) {
    const JsPDF = getJsPDFImpl(jsPDFImpl);

    // Normalize duration to one of the supported tracker lengths.
    const days = parseInt(totalDays, 10);
    const duration = [30, 60, 90, 120].includes(days) ? days : parseInt(normalizeDuration(days), 10);

    const doc = new JsPDF({
        orientation: 'landscape',
        unit: 'pt',
        format: pageSize
    });

    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();

    // Header Section
    // Small logo spans the height of the three header lines (title + metadata).
    const logoSize = 64;
    const logoX = 54;
    const logoY = 32;
    const headerTextX = logoX + logoSize + 12;
    const logo = includeLogo
        ? (logoDataUrl !== undefined ? logoDataUrl : getDefaultLogoDataUrl())
        : null;

    if (logo) {
        try {
            doc.addImage(logo, 'PNG', logoX, logoY, logoSize, logoSize);
        } catch (error) {
            // Ignore malformed image data and keep the text header usable.
        }
    }

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(22);
    doc.setTextColor(15, 23, 42);
    doc.text('HABITFORGE', headerTextX, 45);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(15, 23, 42);
    doc.text(`Goal: ${goal}`, headerTextX, 70);
    doc.text(`Start Date: ${formattedDate}`, headerTextX, 90);
    doc.text(`Target: ${duration}-Day Commitment`, 560, 70);

    // Header separator line
    doc.setLineWidth(1);
    doc.setDrawColor(200, 200, 200);
    doc.line(54, 105, width - 54, 105);

    // Grid Layout Engine (Landscape: 15 items per row, dynamically spaced)
    const rows = Math.ceil(duration / 15);
    const boxSize = 30;
    const startX = 54;
    const endX = width - 54;
    const availableWidth = endX - startX;

    // Spread the 15 boxes smoothly across the available landscape width
    const spacingX = (availableWidth - (15 * boxSize)) / 14;
    const spacingY = 18;
    const startY = 135;

    let dayCounter = 1;
    for (let r = 0; r < rows; r++) {
        for (let col = 0; col < 15; col++) {
            if (dayCounter > duration) break;

            const x = startX + col * (boxSize + spacingX);
            const y = startY + r * (boxSize + spacingY);

            // Shaded fill for major milestones (30, 60, 90)
            if (dayCounter === 30 || dayCounter === 60 || dayCounter === 90) {
                doc.setFillColor(203, 213, 225); // Slate tint (#CBD5E1)
                doc.rect(x, y, boxSize, boxSize, 'FD'); // Fill and stroke
            } else {
                doc.setFillColor(255, 255, 255);
                doc.rect(x, y, boxSize, boxSize, 'S'); // Stroke only
            }

            // Box Number Label
            doc.setFont('Helvetica', 'bold');
            doc.setFontSize(9);
            doc.setTextColor(15, 23, 42);
            doc.text(dayCounter.toString(), x + boxSize / 2, y + boxSize / 2 + 3, { align: 'center' });

            dayCounter++;
        }
    }

    // Quote block: centered just above the Instructions line, kept to 1-2 lines.
    if (includeQuote) {
        const quote = pickQuote(duration, { quoteSeed });
        const quoteText = formatQuote(quote);
        if (quoteText) {
            const maxWidth = width - 108;
            const { lines, fontSize } = fitQuote(doc, quoteText, maxWidth, 2);
            doc.setFont('Helvetica', 'italic');
            doc.setFontSize(fontSize);
            doc.setTextColor(71, 85, 105);

            const lineHeight = fontSize + 3.5;
            const bottomBaseline = Math.min(542, height - 53);
            const firstBaseline = bottomBaseline - (lines.length - 1) * lineHeight;
            lines.forEach((line, index) => {
                doc.text(line, width / 2, firstBaseline + index * lineHeight, { align: 'center' });
            });
        }
    }

    // Footer Instructions (adjusted for landscape height of 612 pt)
    doc.setFont('Helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text('Instructions: Fill in a box every day you spend at least 30 minutes on your habit.', 54, 560);
    doc.text('Shaded boxes mark major milestones (Day 30, 60, and 90). Keep going!', 54, 574);

    return doc;
}

async function generatePDF() {
    const goal = document.getElementById('goal').value.trim();
    const rawDate = document.getElementById('startDate').value;
    const totalDays = parseInt(document.getElementById('length').value, 10);
    const includeQuoteEl = document.getElementById('includeQuote');
    const includeQuote = includeQuoteEl ? includeQuoteEl.checked : true;

    if (!goal) {
        alert('Please enter a habit goal.');
        return;
    }

    // Format start date
    const dateObj = new Date(rawDate + 'T00:00:00');
    const formattedDate = dateObj.toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric'
    });

    const pageSize = document.getElementById('pageSize').value; // 'letter' or 'a4'
    const logoDataUrl = await loadLogoDataUrl();
    const doc = createTrackerPDF({
        goal,
        formattedDate,
        totalDays,
        pageSize,
        includeQuote,
        logoDataUrl
    });

    // Trigger PDF browser download
    doc.save(`habitforge_${totalDays}days.pdf`);
}

if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
        // Default start date to today's date
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('startDate').value = today;

        const form = document.getElementById('trackerForm');
        form.addEventListener('submit', (e) => {
            e.preventDefault();
            generatePDF();
        });
    });
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        QUOTES_BY_DURATION,
        normalizeDuration,
        pickQuote,
        formatQuote,
        fitQuote,
        createTrackerPDF,
        generatePDF
    };
}
