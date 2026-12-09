import { escapeHtml } from "./sanitize";

const JS_TS_KEYWORDS = new Set([
  "abstract", "as", "async", "await", "break", "case", "catch", "class",
  "const", "continue", "debugger", "default", "delete", "do", "else", "enum",
  "export", "extends", "false", "finally", "for", "from", "function", "get",
  "if", "implements", "import", "in", "instanceof", "interface", "let", "new",
  "null", "of", "package", "private", "protected", "public", "readonly",
  "return", "set", "static", "super", "switch", "this", "throw", "true", "try",
  "type", "typeof", "undefined", "var", "void", "while", "with", "yield",
]);

const PY_KEYWORDS = new Set([
  "False", "None", "True", "and", "as", "assert", "async", "await", "break",
  "class", "continue", "def", "del", "elif", "else", "except", "finally",
  "for", "from", "global", "if", "import", "in", "is", "lambda", "nonlocal",
  "not", "or", "pass", "raise", "return", "try", "while", "with", "yield",
]);

const SQL_KEYWORDS = new Set([
  "SELECT", "FROM", "WHERE", "JOIN", "LEFT", "RIGHT", "INNER", "OUTER", "ON",
  "INSERT", "INTO", "VALUES", "UPDATE", "SET", "DELETE", "CREATE", "TABLE",
  "INDEX", "PRIMARY", "KEY", "FOREIGN", "REFERENCES", "NOT", "NULL", "DEFAULT",
  "ORDER", "BY", "GROUP", "HAVING", "LIMIT", "OFFSET", "AS", "AND", "OR", "IN",
  "LIKE", "DISTINCT", "COUNT", "CASE", "WHEN", "THEN", "ELSE", "END", "ASC", "DESC",
  "BEGIN", "COMMIT", "ROLLBACK", "INTEGER", "TEXT", "REAL", "BLOB", "UNIQUE",
]);

const BASH_KEYWORDS = new Set([
  "if", "then", "else", "elif", "fi", "for", "in", "do", "done", "while",
  "case", "esac", "function", "return", "export", "local", "echo", "cd",
  "ls", "rm", "mkdir", "cp", "mv", "cat", "grep", "curl", "npm", "npx", "git",
]);

const C_RUST_GO_KEYWORDS = new Set([
  "auto", "break", "case", "char", "const", "continue", "default", "do",
  "double", "else", "enum", "extern", "float", "for", "func", "fn", "go",
  "goto", "if", "impl", "import", "int", "interface", "let", "long", "loop",
  "map", "match", "mod", "mut", "package", "pub", "range", "return", "self",
  "short", "signed", "sizeof", "static", "struct", "switch", "trait", "type",
  "typedef", "union", "unsigned", "use", "var", "void", "volatile", "where",
  "while", "true", "false", "nil", "nullptr",
]);

function getKeywordSet(lang: string): Set<string> | null {
  switch (lang) {
    case "js":
    case "jsx":
    case "javascript":
    case "ts":
    case "tsx":
    case "typescript":
      return JS_TS_KEYWORDS;
    case "py":
    case "python":
      return PY_KEYWORDS;
    case "sql":
    case "sqlite":
      return SQL_KEYWORDS;
    case "sh":
    case "bash":
    case "shell":
    case "zsh":
      return BASH_KEYWORDS;
    case "c":
    case "cpp":
    case "c++":
    case "rust":
    case "rs":
    case "go":
    case "golang":
    case "java":
    case "kotlin":
    case "swift":
      return C_RUST_GO_KEYWORDS;
    default:
      return null;
  }
}

export function highlightCode(code: string, rawLang: string): string {
  const lang = rawLang.toLowerCase().trim();
  if (lang === "text" || lang === "plain" || lang === "txt") {
    return escapeHtml(code);
  }

  if (lang === "html" || lang === "xml" || lang === "svg") {
    return highlightMarkup(code);
  }

  if (lang === "json") {
    return highlightJson(code);
  }

  const keywords = getKeywordSet(lang);
  const isSql = lang === "sql" || lang === "sqlite";
  const hashComment =
    lang === "py" || lang === "python" || lang === "sh" || lang === "bash" || lang === "shell" || lang === "zsh" || lang === "yaml" || lang === "yml";
  const dashComment = isSql;

  let out = "";
  let i = 0;

  while (i < code.length) {
    const ch = code[i];

    // Block comment /* ... */
    if (ch === "/" && code[i + 1] === "*") {
      const end = code.indexOf("*/", i + 2);
      const stop = end === -1 ? code.length : end + 2;
      out += `<span class="nm-tok-comment">${escapeHtml(code.slice(i, stop))}</span>`;
      i = stop;
      continue;
    }

    // Line comment // ...
    if (ch === "/" && code[i + 1] === "/") {
      const nl = code.indexOf("\n", i);
      const stop = nl === -1 ? code.length : nl;
      out += `<span class="nm-tok-comment">${escapeHtml(code.slice(i, stop))}</span>`;
      i = stop;
      continue;
    }

    // SQL -- comment
    if (dashComment && ch === "-" && code[i + 1] === "-") {
      const nl = code.indexOf("\n", i);
      const stop = nl === -1 ? code.length : nl;
      out += `<span class="nm-tok-comment">${escapeHtml(code.slice(i, stop))}</span>`;
      i = stop;
      continue;
    }

    // Hash # comment
    if (hashComment && ch === "#") {
      const nl = code.indexOf("\n", i);
      const stop = nl === -1 ? code.length : nl;
      out += `<span class="nm-tok-comment">${escapeHtml(code.slice(i, stop))}</span>`;
      i = stop;
      continue;
    }

    // Strings: "...", '...', `...`
    if (ch === '"' || ch === "'" || ch === "`") {
      const quote = ch;
      let j = i + 1;
      while (j < code.length) {
        if (code[j] === "\\" && j + 1 < code.length) {
          j += 2;
          continue;
        }
        if (code[j] === quote) {
          j++;
          break;
        }
        if (quote !== "`" && code[j] === "\n") break;
        j++;
      }
      out += `<span class="nm-tok-string">${escapeHtml(code.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // Numbers
    if (/[0-9]/.test(ch) && (i === 0 || !/[a-zA-Z0-9_$]/.test(code[i - 1]))) {
      let j = i + 1;
      while (j < code.length && /[0-9a-fA-FxXoObB._]/.test(code[j])) j++;
      out += `<span class="nm-tok-number">${escapeHtml(code.slice(i, j))}</span>`;
      i = j;
      continue;
    }

    // Identifiers / Keywords / Types
    if (/[a-zA-Z_$]/.test(ch)) {
      let j = i + 1;
      while (j < code.length && /[a-zA-Z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      const lookup = isSql ? word.toUpperCase() : word;
      if (keywords?.has(lookup)) {
        out += `<span class="nm-tok-keyword">${escapeHtml(word)}</span>`;
      } else if (/^[A-Z][a-zA-Z0-9_]*$/.test(word) && !isSql) {
        out += `<span class="nm-tok-type">${escapeHtml(word)}</span>`;
      } else if (code[j] === "(") {
        out += `<span class="nm-tok-fn">${escapeHtml(word)}</span>`;
      } else {
        out += escapeHtml(word);
      }
      i = j;
      continue;
    }

    out += escapeHtml(ch);
    i++;
  }

  return out;
}

function highlightJson(code: string): string {
  return escapeHtml(code).replace(
    /(&quot;(?:\\.|[^&])*?&quot;)(\s*:)?|\b(true|false|null)\b|\b(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)\b/g,
    (match, str?: string, colon?: string, lit?: string, num?: string) => {
      if (str) {
        if (colon) return `<span class="nm-tok-key">${str}</span>${colon}`;
        return `<span class="nm-tok-string">${str}</span>`;
      }
      if (lit) return `<span class="nm-tok-keyword">${lit}</span>`;
      if (num) return `<span class="nm-tok-number">${num}</span>`;
      return match;
    },
  );
}

function highlightMarkup(code: string): string {
  return escapeHtml(code).replace(
    /(&lt;!--[\s\S]*?--&gt;)|(&lt;\/?)([a-zA-Z0-9:-]+)([\s\S]*?)(\/?&gt;)/g,
    (match, comment?: string, open?: string, tag?: string, attrs?: string, close?: string) => {
      if (comment) return `<span class="nm-tok-comment">${comment}</span>`;
      const coloredAttrs = (attrs || "").replace(
        /(\s+[a-zA-Z0-9:-]+)(=)(&quot;[^&]*?&quot;|&#39;[^&]*?&#39;)/g,
        '<span class="nm-tok-key">$1</span>$2<span class="nm-tok-string">$3</span>',
      );
      return `${open}<span class="nm-tok-keyword">${tag}</span>${coloredAttrs}${close}`;
    },
  );
}
