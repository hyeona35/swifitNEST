export type DiffLineType = "equal" | "add" | "remove";

export interface DiffLine {
  type: DiffLineType;
  oldLineNumber: number | null;
  newLineNumber: number | null;
  content: string;
}

export interface DiffResult {
  lines: DiffLine[];
  added: number;
  removed: number;
}

/**
 * Computes a clean line-by-line diff between two strings using LCS dynamic programming.
 */
export function computeLineDiff(oldText: string, newText: string): DiffResult {
  const oldLines = oldText === "" ? [] : oldText.replace(/\r\n/g, "\n").split("\n");
  const newLines = newText === "" ? [] : newText.replace(/\r\n/g, "\n").split("\n");

  const n = oldLines.length;
  const m = newLines.length;

  // Trim identical prefix and suffix to keep DP compact for large documents
  let prefix = 0;
  while (prefix < n && prefix < m && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < n - prefix &&
    suffix < m - prefix &&
    oldLines[n - 1 - suffix] === newLines[m - 1 - suffix]
  ) {
    suffix++;
  }

  const midOld = oldLines.slice(prefix, n - suffix);
  const midNew = newLines.slice(prefix, m - suffix);
  const aLen = midOld.length;
  const bLen = midNew.length;

  const lines: DiffLine[] = [];
  for (let i = 0; i < prefix; i++) {
    lines.push({
      type: "equal",
      oldLineNumber: i + 1,
      newLineNumber: i + 1,
      content: oldLines[i],
    });
  }

  let added = 0;
  let removed = 0;

  if (aLen * bLen <= 400_000) {
    const dp: Int32Array[] = Array.from({ length: aLen + 1 }, () => new Int32Array(bLen + 1));
    for (let i = aLen - 1; i >= 0; i--) {
      for (let j = bLen - 1; j >= 0; j--) {
        if (midOld[i] === midNew[j]) {
          dp[i][j] = dp[i + 1][j + 1] + 1;
        } else {
          dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
      }
    }

    let i = 0;
    let j = 0;
    while (i < aLen && j < bLen) {
      if (midOld[i] === midNew[j]) {
        lines.push({
          type: "equal",
          oldLineNumber: prefix + i + 1,
          newLineNumber: prefix + j + 1,
          content: midOld[i],
        });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        lines.push({
          type: "remove",
          oldLineNumber: prefix + i + 1,
          newLineNumber: null,
          content: midOld[i],
        });
        removed++;
        i++;
      } else {
        lines.push({
          type: "add",
          oldLineNumber: null,
          newLineNumber: prefix + j + 1,
          content: midNew[j],
        });
        added++;
        j++;
      }
    }

    while (i < aLen) {
      lines.push({
        type: "remove",
        oldLineNumber: prefix + i + 1,
        newLineNumber: null,
        content: midOld[i],
      });
      removed++;
      i++;
    }

    while (j < bLen) {
      lines.push({
        type: "add",
        oldLineNumber: null,
        newLineNumber: prefix + j + 1,
        content: midNew[j],
      });
      added++;
      j++;
    }
  } else {
    // Fallback for extraordinarily huge diffs
    for (let i = 0; i < aLen; i++) {
      lines.push({
        type: "remove",
        oldLineNumber: prefix + i + 1,
        newLineNumber: null,
        content: midOld[i],
      });
      removed++;
    }
    for (let j = 0; j < bLen; j++) {
      lines.push({
        type: "add",
        oldLineNumber: null,
        newLineNumber: prefix + j + 1,
        content: midNew[j],
      });
      added++;
    }
  }

  for (let k = 0; k < suffix; k++) {
    lines.push({
      type: "equal",
      oldLineNumber: n - suffix + k + 1,
      newLineNumber: m - suffix + k + 1,
      content: oldLines[n - suffix + k],
    });
  }

  return { lines, added, removed };
}
