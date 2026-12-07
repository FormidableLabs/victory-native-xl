/**
 * Default axis label formatter. A module-level function, rather than an inline
 * default parameter, keeps its identity stable across renders and lets React
 * Compiler compile the axis components.
 */
export const formatLabelAsString = (label: unknown) => String(label);
