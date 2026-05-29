/**
 * LIST Coordinate Synchronization Utility
 * 
 * Maps coordinates between two coordinate spaces:
 * 1. HTML Canvas Viewport (in pixels, scaled by browser zoom).
 * 2. Native PDF Document (in points, where 1 inch = 72 points, zoom-independent).
 */

/**
 * Calculates the scale relationship between the native PDF dimensions (in points)
 * and the rendered HTML container size at zoom level 1.0 (in CSS pixels).
 * 
 * @param {number} pdfWidthInPoints - The original width of the PDF page in points (e.g., A4 is 595.27).
 * @param {number} pdfHeightInPoints - The original height of the PDF page in points (e.g., A4 is 841.89).
 * @param {number} htmlWidthAtZoom1 - The width of the rendered HTML Page component at scale=1.
 * @param {number} htmlHeightAtZoom1 - The height of the rendered HTML Page component at scale=1.
 * @returns {{scaleX: number, scaleY: number}} The scale factors.
 */
export function getScaleFactors(
  pdfWidthInPoints,
  pdfHeightInPoints,
  htmlWidthAtZoom1,
  htmlHeightAtZoom1
) {
  if (!htmlWidthAtZoom1 || !htmlHeightAtZoom1) {
    return { scaleX: 1, scaleY: 1 };
  }
  
  return {
    scaleX: pdfWidthInPoints / htmlWidthAtZoom1,
    scaleY: pdfHeightInPoints / htmlHeightAtZoom1
  };
}

/**
 * Converts screen HTML coordinate inputs (pixels at current zoom) into absolute PDF points.
 * Call this when a user draws, drags, or resizes an element on screen before saving or sending.
 * 
 * @param {number} htmlX - Left position relative to the page wrapper (in pixels).
 * @param {number} htmlY - Top position relative to the page wrapper (in pixels).
 * @param {number} htmlWidth - Width (in pixels).
 * @param {number} htmlHeight - Height (in pixels).
 * @param {number} scaleX - Scale factor X (points per pixel at zoom 1.0).
 * @param {number} scaleY - Scale factor Y (points per pixel at zoom 1.0).
 * @param {number} zoom - Current editor zoom level (e.g. 1.2 for 120%).
 * @returns {{x: number, y: number, width: number, height: number}} Native PDF coordinates in points.
 */
export function htmlToPdf(htmlX, htmlY, htmlWidth, htmlHeight, scaleX, scaleY, zoom) {
  const z = zoom || 1.0;
  return {
    x: (htmlX / z) * scaleX,
    y: (htmlY / z) * scaleY,
    width: (htmlWidth / z) * scaleX,
    height: (htmlHeight / z) * scaleY
  };
}

/**
 * Converts absolute PDF points into screen HTML viewport values (pixels at current zoom).
 * Call this when placing draggable fields or masks on screen so they scale correctly with the PDF background.
 * 
 * @param {number} pdfX - Native X coordinate (points).
 * @param {number} pdfY - Native Y coordinate (points).
 * @param {number} pdfWidth - Native width (points).
 * @param {number} pdfHeight - Native height (points).
 * @param {number} scaleX - Scale factor X (points per pixel at zoom 1.0).
 * @param {number} scaleY - Scale factor Y (points per pixel at zoom 1.0).
 * @param {number} zoom - Current editor zoom level (e.g. 1.2 for 120%).
 * @returns {{left: number, top: number, width: number, height: number}} Styled pixel coordinates for CSS positioning.
 */
export function pdfToHtml(pdfX, pdfY, pdfWidth, pdfHeight, scaleX, scaleY, zoom) {
  const z = zoom || 1.0;
  
  // Guard against invalid divisions
  const sX = scaleX || 1.0;
  const sY = scaleY || 1.0;
  
  return {
    left: (pdfX / sX) * z,
    top: (pdfY / sY) * z,
    width: (pdfWidth / sX) * z,
    height: (pdfHeight / sY) * z
  };
}

/**
 * Helper: Convert float RGB [r, g, b] (0 to 1) to Hex color string "#rrggbb"
 */
export function rgbToHex(rgb) {
  if (!rgb || !Array.isArray(rgb) || rgb.length < 3) return '#000000';
  return '#' + rgb.map(v => {
    const byte = Math.max(0, Math.min(255, Math.round(v * 255)));
    return byte.toString(16).padStart(2, '0');
  }).join('');
}

/**
 * Helper: Convert Hex color string "#rrggbb" to float RGB [r, g, b] (0 to 1)
 */
export function hexToRgb(hex) {
  const cleanHex = hex.startsWith('#') ? hex.slice(1) : hex;
  if (cleanHex.length < 6) return [0, 0, 0];
  const r = parseInt(cleanHex.slice(0, 2), 16) / 255;
  const g = parseInt(cleanHex.slice(2, 4), 16) / 255;
  const b = parseInt(cleanHex.slice(4, 6), 16) / 255;
  return [r, g, b];
}

