/**
 * Format currency with ₪ symbol and thousands separator
 * @param {number} value - The numeric value
 * @returns {string} Formatted currency string
 */
export function formatCurrency(value) {
  if (value === null || value === undefined || isNaN(value)) {
    return '₪ 0';
  }

  const numValue = Number(value);
  const absValue = Math.abs(numValue);
  
  // Format with thousands separator
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absValue);

  const sign = numValue < 0 ? '-' : '';
  return `${sign}₪ ${formatted}`;
}

/**
 * Format percentage with max 2 decimals
 * @param {number} value - The percentage value
 * @returns {string} Formatted percentage string
 */
export function formatPercent(value) {
  if (value === null || value === undefined || isNaN(value)) {
    return '0%';
  }

  const numValue = Number(value);
  
  // If it's a whole number, don't show decimals
  if (numValue % 1 === 0) {
    return `${Math.round(numValue)}%`;
  }
  
  return `${numValue.toFixed(2)}%`;
}

/**
 * Get color for profit values
 * @param {number} profit - The profit value
 * @returns {string} Color hex code
 */
export function getProfitColor(profit) {
  return profit > 0 ? '#4ade80' : profit < 0 ? '#ef4444' : '#e0e0e0';
}

/**
 * Get color for margin percentage
 * @param {number} margin - The margin percentage
 * @returns {string} Color hex code
 */
export function getMarginColor(margin) {
  if (margin >= 40) return '#4ade80';
  if (margin >= 15) return '#fb923c';
  return '#ef4444';
}

/**
 * Get status label and color
 * @param {number} margin - The margin percentage
 * @returns {object} {label, color}
 */
export function getStatusInfo(margin) {
  if (margin >= 40) {
    return { label: 'صحي', color: '#4ade80' };
  }
  if (margin >= 15) {
    return { label: 'متوسط', color: '#fb923c' };
  }
  return { label: 'خطر', color: '#ef4444' };
}