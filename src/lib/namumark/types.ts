export interface HeadingNode {
  id: string; // e.g. "s-1.2"
  number: string; // e.g. "1.2"
  level: number; // 1..6
  text: string; // plain text
  html: string; // rendered inline HTML
  sectionIndex: number; // 1-based section index for section editing
  folded: boolean;
}

export interface FootnoteItem {
  id: string; // DOM anchor id e.g. "fn-1"
  label: string; // display label e.g. "1" or "각주명"
  html: string; // rendered inline HTML
  refCount: number;
}

export interface CategoryRef {
  name: string;
  blur: boolean;
}

export interface NamumarkOptions {
  /** Current document title (used for relative links like ../ or /sub and edit links) */
  documentTitle?: string;
  /** Set of existing document titles for red-link detection */
  existingTitles?: Set<string>;
  /** Resolver for [include(틀:..., key=val)] transclusion */
  resolveInclude?: (title: string) => string | null;
  /** Resolver for uploaded local wiki files ([[파일:이름.png]]) -> URL */
  resolveFileUrl?: (filename: string) => string | null;
  /** Total document count for [pagecount] macro */
  pageCount?: number;
  /** Optional namespace-scoped count resolver for [pagecount(namespace)] */
  getNamespaceCount?: (namespace: string) => number;
  /** Optional category-scoped count resolver for [pagecount(분류:name)] */
  getCategoryCount?: (categoryName: string) => number;
  /** Whether to show [편집] links on headings */
  showSectionEdit?: boolean;
  /** Internal recursion depth for include protection */
  _includeDepth?: number;
  /** Internal set of already-included documents to prevent cycles */
  _includedStack?: Set<string>;
  /** Internal template parameters for #!if conditional evaluation */
  _templateParams?: Record<string, string>;
}

export interface NamumarkResult {
  html: string;
  headings: HeadingNode[];
  footnotes: FootnoteItem[];
  categories: string[];
  categoryRefs: CategoryRef[];
  links: string[];
  includes: string[];
  redirect: string | null;
}

export interface NamumarkMetadata {
  categories: string[];
  links: string[];
  includes: string[];
  redirect: string | null;
}
