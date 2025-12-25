// Financial constants for CinMix OS
export const FINANCIAL_CONSTANTS = {
  TARGET_MARGIN: 40,  // Target profit margin %
  MIN_MARGIN: 15,     // Minimum acceptable margin %
  CURRENCY: '₪',      // Default currency symbol (ILS)
};

// Format money with currency symbol and proper separators
export function formatMoney(value) {
  if (value === null || value === undefined || isNaN(value)) {
    return `${FINANCIAL_CONSTANTS.CURRENCY} 0`;
  }

  const numValue = Number(value);
  
  // Format with locale for thousands separators
  const formatted = new Intl.NumberFormat('he-IL', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Math.abs(numValue));

  // Add LRM (Left-to-Right Mark) to ensure proper RTL display
  const sign = numValue < 0 ? '-' : '';
  return `\u200E${sign}${FINANCIAL_CONSTANTS.CURRENCY} ${formatted}`;
}

// Format percentage with proper decimals
export function formatPercent(value) {
  if (value === null || value === undefined || isNaN(value)) {
    return '0%';
  }

  const numValue = Number(value);
  const formatted = numValue.toFixed(2);
  
  return `${formatted}%`;
}

// Margin health status
export function getMarginHealth(margin) {
  if (margin >= FINANCIAL_CONSTANTS.TARGET_MARGIN) {
    return { status: 'healthy', label: 'صحي', color: '#4ade80' };
  }
  if (margin >= FINANCIAL_CONSTANTS.MIN_MARGIN) {
    return { status: 'medium', label: 'متوسط', color: '#fb923c' };
  }
  return { status: 'danger', label: 'خطر', color: '#ef4444' };
}

// Calculate profit margin
export function calculateMargin(revenue, cost) {
  if (revenue === 0) return 0;
  const netProfit = revenue - cost;
  return (netProfit / revenue) * 100;
}