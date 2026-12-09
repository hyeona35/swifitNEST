"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface RawSourceClientProps {
  content: string;
}

export function RawSourceClient({ content }: RawSourceClientProps) {
  const [copied, setCopied] = useState(false);
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const byteSize = new TextEncoder().encode(content).length;

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "8px 14px",
          background: "var(--bg-subtle)",
          border: "1px solid var(--border)",
          borderBottom: "none",
          borderRadius: "var(--radius-sm) var(--radius-sm) 0 0",
          fontSize: "12.5px",
          color: "var(--text-secondary)",
        }}
      >
        <span>
          {lines.length.toLocaleString("ko-KR")}줄 · {byteSize.toLocaleString("ko-KR")} bytes
        </span>
        <button type="button" className="btn btn-sm" onClick={handleCopy}>
          {copied ? <Check size={13} /> : <Copy size={13} />}
          <span>{copied ? "복사됨" : "원본 복사"}</span>
        </button>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table className="diff-table">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx}>
                <td className="diff-line-num">{idx + 1}</td>
                <td className="diff-line-code">{line || " "}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
