const HTML_ESCAPE_MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export function escapeHtml(str: string): string {
  return str.replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch] || ch);
}

export function escapeAttr(str: string): string {
  return escapeHtml(str).replace(/\n/g, " ");
}

const VALID_NAMED_COLORS = new Set([
  "black", "silver", "gray", "grey", "white", "maroon", "red", "purple",
  "fuchsia", "green", "lime", "olive", "yellow", "navy", "blue", "teal",
  "aqua", "orange", "aliceblue", "antiquewhite", "aquamarine", "azure",
  "beige", "bisque", "blanchedalmond", "blueviolet", "brown", "burlywood",
  "cadetblue", "chartreuse", "chocolate", "coral", "cornflowerblue",
  "cornsilk", "crimson", "cyan", "darkblue", "darkcyan", "darkgoldenrod",
  "darkgray", "darkgreen", "darkgrey", "darkkhaki", "darkmagenta",
  "darkolivegreen", "darkorange", "darkorchid", "darkred", "darksalmon",
  "darkseagreen", "darkslateblue", "darkslategray", "darkslategrey",
  "darkturquoise", "darkviolet", "deeppink", "deepskyblue", "dimgray",
  "dimgrey", "dodgerblue", "firebrick", "floralwhite", "forestgreen",
  "gainsboro", "ghostwhite", "gold", "goldenrod", "greenyellow", "honeydew",
  "hotpink", "indianred", "indigo", "ivory", "khaki", "lavender",
  "lavenderblush", "lawngreen", "lemonchiffon", "lightblue", "lightcoral",
  "lightcyan", "lightgoldenrodyellow", "lightgray", "lightgreen", "lightgrey",
  "lightpink", "lightsalmon", "lightseagreen", "lightskyblue",
  "lightslategray", "lightslategrey", "lightsteelblue", "lightyellow",
  "limegreen", "linen", "magenta", "mediumaquamarine", "mediumblue",
  "mediumorchid", "mediumpurple", "mediumseagreen", "mediumslateblue",
  "mediumspringgreen", "mediumturquoise", "mediumvioletred", "midnightblue",
  "mintcream", "mistyrose", "moccasin", "navajowhite", "oldlace",
  "olivedrab", "orangered", "orchid", "palegoldenrod", "palegreen",
  "paleturquoise", "palevioletred", "papayawhip", "peachpuff", "peru",
  "pink", "plum", "powderblue", "rebeccapurple", "rosybrown", "royalblue",
  "saddlebrown", "salmon", "sandybrown", "seagreen", "seashell", "sienna",
  "skyblue", "slateblue", "slategray", "slategrey", "snow", "springgreen",
  "steelblue", "tan", "thistle", "tomato", "turquoise", "violet", "wheat",
  "whitesmoke", "yellowgreen", "transparent", "inherit", "currentcolor",
]);

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;

export function sanitizeSingleColor(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (HEX_COLOR_RE.test(value)) return value;
  if (RGB_COLOR_RE.test(value)) return value;
  const lower = value.toLowerCase();
  if (VALID_NAMED_COLORS.has(lower)) return lower;
  // Also allow hex without leading '#' if 3 or 6 hex chars
  if (/^(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value)) {
    return `#${value}`;
  }
  return null;
}

export interface DualColor {
  light: string;
  dark: string | null;
}

export function parseDualColor(raw: string): DualColor | null {
  const parts = raw.split(",").map((s) => s.trim());
  if (parts.length === 1) {
    const light = sanitizeSingleColor(parts[0]);
    return light ? { light, dark: null } : null;
  }
  if (parts.length === 2) {
    const light = sanitizeSingleColor(parts[0]);
    const dark = sanitizeSingleColor(parts[1]);
    if (!light && !dark) return null;
    return { light: light || dark!, dark: dark || null };
  }
  return null;
}

export function sanitizeSize(raw: string): string | null {
  const value = raw.trim();
  if (/^\d+(?:\.\d+)?(?:px|%|em|rem|vw|vh)?$/.test(value)) {
    return /^\d+(?:\.\d+)?$/.test(value) ? `${value}px` : value;
  }
  if (value === "auto") return "auto";
  return null;
}

export function sanitizeExternalUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  if (/^https?:\/\/[^\s<>"']+$/i.test(value)) {
    return value;
  }
  if (/^\/[^\s<>"']*$/.test(value) && !value.startsWith("//")) {
    return value;
  }
  return null;
}

const ALLOWED_CSS_PROPS = new Set([
  "color",
  "background",
  "background-color",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-color",
  "border-width",
  "border-style",
  "border-radius",
  "padding",
  "padding-top",
  "padding-right",
  "padding-bottom",
  "padding-left",
  "margin",
  "margin-top",
  "margin-right",
  "margin-bottom",
  "margin-left",
  "width",
  "max-width",
  "min-width",
  "height",
  "max-height",
  "min-height",
  "font-size",
  "font-weight",
  "font-style",
  "text-align",
  "text-decoration",
  "line-height",
  "letter-spacing",
  "display",
  "flex",
  "flex-direction",
  "flex-wrap",
  "justify-content",
  "align-items",
  "gap",
  "float",
  "clear",
  "overflow",
  "overflow-x",
  "overflow-y",
  "box-shadow",
  "opacity",
  "vertical-align",
  "white-space",
  "word-break",
]);

const FORBIDDEN_CSS_VALUE_RE = /(?:url\s*\(|expression\s*\(|javascript:|@import|behavior\s*:|-moz-binding)/i;

export function sanitizeInlineStyle(styleStr: string): string {
  const safeParts: string[] = [];
  const declarations = styleStr.split(";");
  for (const decl of declarations) {
    const colon = decl.indexOf(":");
    if (colon <= 0) continue;
    const prop = decl.slice(0, colon).trim().toLowerCase();
    const val = decl.slice(colon + 1).trim();
    if (!ALLOWED_CSS_PROPS.has(prop)) continue;
    if (!val || val.length > 200) continue;
    if (FORBIDDEN_CSS_VALUE_RE.test(val)) continue;
    // Disallow fixed positioning or extreme z-index abuse
    if (prop === "display" && !/^(block|inline|inline-block|flex|inline-flex|grid|none|table|table-cell)$/i.test(val)) {
      continue;
    }
    safeParts.push(`${prop}: ${val}`);
  }
  return safeParts.join("; ");
}
