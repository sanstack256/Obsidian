/**
 * Exact integer-paise INR money utilities (1 INR = 100 paise).
 * Preserves OBSIDIAN's zero-floating-point-drift invariant across DB & API layers.
 */

function toPaise(rupees) {
    const num = Number(rupees);
    if (!Number.isFinite(num)) {
        throw new Error('Amount must be a finite number.');
    }
    return BigInt(Math.round(num * 100));
}

function fromPaise(paise) {
    if (paise === null || paise === undefined) return 0;
    const val = typeof paise === 'bigint' ? Number(paise) : Number(paise);
    return Math.round(val) / 100;
}

function formatINR(rupees) {
    const num = Number(rupees);
    if (!Number.isFinite(num)) return '₹0';
    const hasDecimals = Math.abs(num % 1) > 0.001;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: hasDecimals ? 2 : 0,
        maximumFractionDigits: hasDecimals ? 2 : 0
    }).format(num);
}

module.exports = {
    toPaise,
    fromPaise,
    formatINR
};
