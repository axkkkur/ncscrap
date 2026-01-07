/**
 * Console Override for Production
 * Disables all console methods in production for silent operation
 */

// Check if we're in production or console logging is disabled
const isProduction = process.env.NODE_ENV === "production";
const consoleDisabled = process.env.DISABLE_CONSOLE === "true";

// Store original console methods for potential restoration
const originalConsole = {
  log: console.log,
  info: console.info,
  warn: console.warn,
  error: console.error,
  debug: console.debug,
  trace: console.trace,
  table: console.table,
  time: console.time,
  timeEnd: console.timeEnd,
  timeLog: console.timeLog,
  group: console.group,
  groupCollapsed: console.groupCollapsed,
  groupEnd: console.groupEnd,
  clear: console.clear,
  count: console.count,
  countReset: console.countReset,
  assert: console.assert,
  dir: console.dir,
  dirxml: console.dirxml,
};

// No-op function for production
const noOp = () => {};

/**
 * Initialize console override based on environment
 * Only override if explicitly requested to avoid startup issues
 */
export function initializeConsoleOverride(): void {
  // Only disable console if explicitly requested AND in production
  if (isProduction && consoleDisabled) {
    // Disable main console methods in production
    console.log = noOp;
    console.info = noOp;
    console.warn = noOp;
    console.debug = noOp;

    // Keep error methods for critical issues
    // console.error = noOp;  // Commented out to keep errors visible

    // Optional methods
    console.trace = noOp;
    console.table = noOp;
    console.time = noOp;
    console.timeEnd = noOp;
    console.timeLog = noOp;
    console.group = noOp;
    console.groupCollapsed = noOp;
    console.groupEnd = noOp;
    console.clear = noOp;
    console.count = noOp;
    console.countReset = noOp;
    console.dir = noOp;
    console.dirxml = noOp;

    // Optional: Add a single startup message to confirm console is disabled
    if (process.env.CONSOLE_STARTUP_MESSAGE !== "false") {
      originalConsole.log("🔇 Console output disabled for production mode");
    }
  }
}

/**
 * Restore original console methods (for testing or debugging)
 */
export function restoreConsole(): void {
  console.log = originalConsole.log;
  console.info = originalConsole.info;
  console.warn = originalConsole.warn;
  console.error = originalConsole.error;
  console.debug = originalConsole.debug;
  console.trace = originalConsole.trace;
  console.table = originalConsole.table;
  console.time = originalConsole.time;
  console.timeEnd = originalConsole.timeEnd;
  console.timeLog = originalConsole.timeLog;
  console.group = originalConsole.group;
  console.groupCollapsed = originalConsole.groupCollapsed;
  console.groupEnd = originalConsole.groupEnd;
  console.clear = originalConsole.clear;
  console.count = originalConsole.count;
  console.countReset = originalConsole.countReset;
  console.assert = originalConsole.assert;
  console.dir = originalConsole.dir;
  console.dirxml = originalConsole.dirxml;
}

/**
 * Check if console is currently disabled
 */
export function isConsoleDisabled(): boolean {
  return isProduction || consoleDisabled;
}

/**
 * Safe console methods that work even when console is disabled
 * Use these for critical production debugging if needed
 */
export const safeConsole = {
  log: originalConsole.log,
  info: originalConsole.info,
  warn: originalConsole.warn,
  error: originalConsole.error,
  debug: originalConsole.debug,
};

// Manual initialization - call initializeConsoleOverride() when ready
// initializeConsoleOverride();
