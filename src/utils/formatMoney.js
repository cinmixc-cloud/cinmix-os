/**
 * Format number as money with currency symbol
 * @param {number} value - The numeric value to format
 * @param {string} currency - Currency symbol (default: ₪)
 * @param {boolean} hideZeroDecimals - Hide .00 for whole numbers (default: true)
 * @returns {string} Formatted money string
 */
export function formatMoney(value, currency = '₪', hideZeroDecimals = true) {
  if (value === null || value === undefined || isNaN(value)) {
    return `${currency} 0`;
  }

  const numValue = Number(value);
  
  // Format with thousands separator and 2 decimals
  const formatted = numValue.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Remove .00 if it's a whole number and hideZeroDecimals is true
  const finalFormatted = hideZeroDecimals && numValue % 1 === 0
    ? formatted.replace(/\.00$/, '')
    : formatted;

  return `${currency} ${finalFormatted}`;
}

/**
 * Format percentage with 2 decimals
 * @param {number} value - The percentage value
 * @param {boolean} hideZeroDecimals - Hide .00 for whole numbers (default: true)
 * @returns {string} Formatted percentage string
 */
export function formatPercent(value, hideZeroDecimals = true) {
  if (value === null || value === undefined || isNaN(value)) {
    return '0%';
  }

  const numValue = Number(value);
  const formatted = numValue.toFixed(2);
  
  const finalFormatted = hideZeroDecimals && numValue % 1 === 0
    ? Math.round(numValue).toString()
    : formatted;

  return `${finalFormatted}%`;
}