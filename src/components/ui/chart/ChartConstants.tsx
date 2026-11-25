
// CHART CONSTANTS

export const METRIC_COLORS = {
  "SUS": "#3366FF", // Blue as requested
  "CSAT": "#00B4A3", // Teal
  "CSAT Index": "#00B4A3", // Teal (legacy alias)
  "Look and Feel": "#5E8BFF", // Soft blue as requested
  "Ease of Use": "#00CDB9", // Aqua 60 for Ease of Use
  "Meet User Needs": "#FD5487", // Pink
  "User Needs": "#FD5487", // Pink (legacy alias)
  "System Performance": "#00CDB9", // Aqua 60 for System Performance
  "Ops Impact": "#fc673a", // Ops Impact
  "Desirability": "#3b82f6" // Desirability
};

// Export METRIC_COLORS as CHART_COLORS to ensure backward compatibility
export const CHART_COLORS = METRIC_COLORS;

// Default colors array for sequential color assignment
export const DEFAULT_COLORS = [
  "#3366FF", // Blue
  "#33CCFF", // Light Blue
  "#5E8BFF", // Soft Blue
  "#A259FF", // Violet
  "#a855f7", // Purple
  "#00CDB9", // Aqua 60
  "#fc673a", // Orange
  "#3b82f6", // Blue
  "#6366f1", // Indigo
  "#8b5cf6"  // Violet
];

export const THEME = {
  fontFamily: 'Inter, system-ui, sans-serif',
  fontSize: 11, // Reduced from 12
  textColor: '#64748b',
  gridColor: '#f1f5f9',
  tickColor: '#cbd5e1',
  axisColor: '#cbd5e1',
  legendColor: '#334155',
  tooltipBg: '#1e293b',
  tooltipTextColor: '#fff'
};

export const TOOLTIP_STYLES = {
  container: {
    backgroundColor: THEME.tooltipBg,
    borderRadius: '6px',
    padding: '8px 12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
    border: 'none',
    color: THEME.tooltipTextColor
  },
  content: {
    padding: '4px 0',
    fontSize: '12px'
  },
  metric: {
    fontWeight: 600
  },
  date: {
    fontSize: '11px',
    opacity: 0.9
  },
  testUsers: {
    fontSize: '11px',
    opacity: 0.8
  }
};
