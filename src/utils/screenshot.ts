import * as fs from 'fs';
import * as path from 'path';

/**
 * Ensures the directory for a screenshot path exists and adds .png extension if missing
 */
export function ensureScreenshotPath(screenshotPath: string): `${string}.png` | `${string}.jpeg` | `${string}.webp` {
  const dir = path.dirname(screenshotPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  // Ensure .png extension for Puppeteer compatibility
  if (!screenshotPath.match(/\.(png|jpeg|webp)$/)) {
    screenshotPath += '.png';
  }
  return screenshotPath as `${string}.png`;
}

/**
 * Creates a timestamped screenshot path
 */
export function createScreenshotPath(prefix: string, directory: string, id?: string): string {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = id ? `${prefix}_${id}_${timestamp}.png` : `${prefix}_${timestamp}.png`;
  return path.join(directory, filename);
}

/**
 * Creates screenshot options for puppeteer
 */
export function createScreenshotOptions(path: string, options: { fullPage?: boolean } = {}): { path: `${string}.png` | `${string}.jpeg` | `${string}.webp`; fullPage: boolean } {
  return {
    path: ensureScreenshotPath(path),
    fullPage: options.fullPage !== undefined ? options.fullPage : true
  };
} 