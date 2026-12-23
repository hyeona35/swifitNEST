import { describe, expect, it } from "vitest";
import { extractSection, renderNamumark, replaceSection } from "../index";

describe("Namumark Parser", () => {
  it("renders inline formatting accurately and safely escapes XSS", () => {
    const res = renderNamumark(
      "'''bold''' ''italic'' '''''both''''' ~~strike~~ --strike2-- __under__ ^^sup^^ ,,sub,, <script>alert(1)</script>",
    );
    expect(res.html).toContain("<strong>bold</strong>");
    expect(res.html).toContain("<em>italic</em>");
    expect(res.html).toContain("<strong><em>both</em></strong>");
    expect(res.html).toContain('<del class="nm-del">strike</del>');
    expect(res.html).toContain('<del class="nm-del">strike2</del>');
    expect(res.html).toContain('<u class="nm-u">under</u>');
    expect(res.html).toContain('<sup class="nm-sup">sup</sup>');
    expect(res.html).toContain('<sub class="nm-sub">sub</sub>');
    expect(res.html).not.toContain("<script>");
    expect(res.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  });

  it("renders dual light/dark colors and font size scaling", () => {
    const res = renderNamumark("{{{+2 크게}}} {{{#000000,#ffffff 자동색상}}} {{{리터럴 '''미적용'''}}}");
    expect(res.html).toContain("font-size: 1.32em");
    expect(res.html).toContain("nm-dual-color");
    expect(res.html).toContain("--nm-c-light: #000000; --nm-c-dark: #ffffff");
    expect(res.html).toContain('<code class="nm-inline-code">리터럴 &#39;&#39;&#39;미적용&#39;&#39;&#39;</code>');
  });

  it("handles headings, folded headings, hierarchical numbering, and TOC", () => {
    const src = `[목차]
== 첫째 ==
내용1
=== 하위 ===
내용1-1
==# 접힌 문단 #==
숨김내용`;
    const res = renderNamumark(src, { documentTitle: "테스트" });
    expect(res.headings).toHaveLength(3);
    expect(res.headings[0].number).toBe("1");
    expect(res.headings[1].number).toBe("1.1");
    expect(res.headings[2].number).toBe("2");
    expect(res.headings[2].folded).toBe(true);
    expect(res.html).toContain('id="toc"');
    expect(res.html).toContain("is-collapsed");
    expect(res.html).toContain("?section=1");
  });

  it("extracts categories, links, red links, relative links, and external links", () => {
    const res = renderNamumark(
      "[[분류:테스트]] [[존재함]] [[없음]] [[/하위]] [[https://example.com|예시]] [[javascript:alert(1)|차단]]",
      {
        documentTitle: "부모",
        existingTitles: new Set(["존재함", "부모/하위"]),
      },
    );
    expect(res.categories).toEqual(["테스트"]);
    expect(res.links).toContain("존재함");
    expect(res.links).toContain("없음");
    expect(res.links).toContain("부모/하위");
    expect(res.html).toContain('class="wiki-link" href="/w/%EC%A1%B4%EC%9E%AC%ED%95%A8"');
    expect(res.html).toContain('class="wiki-link wiki-link-missing" href="/w/%EC%97%86%EC%9D%8C"');
    expect(res.html).toContain('class="wiki-link-external" href="https://example.com"');
    expect(res.html).not.toContain("javascript:alert");
  });

  it("renders numbered and reusable named footnotes", () => {
    const res = renderNamumark("본문[* 첫 각주] 그리고[*별명 이름 각주] 재사용[*별명]");
    expect(res.footnotes).toHaveLength(2);
    expect(res.footnotes[0].label).toBe("1");
    expect(res.footnotes[1].label).toBe("별명");
    expect(res.footnotes[1].refCount).toBe(2);
    expect(res.html).toContain('id="fn-1"');
    expect(res.html).toContain('id="fn-2"');
  });

  it("renders Namumark tables with colspan, rowspan, alignment, and colors", () => {
    const src = `|표 제목|
||<tablewidth=100%><-2><:><#00897b,#134e4a> 헤더 ||
||<|2> 왼쪽 || 오른쪽1 ||
|| 오른쪽2 ||`;
    const res = renderNamumark(src);
    expect(res.html).toContain('<caption class="nm-table-caption">표 제목</caption>');
    expect(res.html).toContain('colspan="2"');
    expect(res.html).toContain('rowspan="2"');
    expect(res.html).toContain("text-align: center");
    expect(res.html).toContain("nm-dual-bg");
  });

  it("handles folding blocks, syntax blocks, wiki blocks, and safe CSS filtering", () => {
    const src = `{{{#!folding 자세히 보기
접힌 내용 '''강조'''
}}}
{{{#!wiki style="color: red; background: url(javascript:evil); padding: 8px;"
안전한 블록
}}}
{{{#!syntax ts
const x = 1 < 2;
}}}`;
    const res = renderNamumark(src);
    expect(res.html).toContain('<details class="nm-folding">');
    expect(res.html).toContain("<strong>강조</strong>");
    expect(res.html).toContain("color: red; padding: 8px");
    expect(res.html).not.toContain("javascript:evil");
    expect(res.html).toContain("nm-tok-keyword");
    expect(res.html).toContain("nm-code-copy");
    expect(res.html).toContain("&lt;");
  });

  it("renders KaTeX math via <math> tag and [math(...)] macro", () => {
    const res = renderNamumark("인라인 <math>E = mc^2</math> 및 매크로 [math(\\frac{a}{b})]");
    expect(res.html).toContain('class="nm-math"');
    expect(res.html).toContain("katex");
  });

  it("supports [anchor(name)] and [pagecount(namespace)] macros", () => {
    const res = renderNamumark("[anchor(custom-spot)] 총 [pagecount]개 중 틀 [pagecount(틀)]개", {
      pageCount: 12,
      getNamespaceCount: (ns) => (ns === "틀" ? 3 : 0),
    });
    expect(res.html).toContain('<span id="custom-spot" class="nm-anchor"></span>');
    expect(res.html).toContain("12");
    expect(res.html).toContain("3");
  });

  it("supports [include(...)] transclusion with parameter substitution and cycle guard", () => {
    const templates: Record<string, string> = {
      "틀:인사": "안녕, '''@이름=방문자@'''!",
      "틀:순환": "[include(틀:순환)]",
    };
    const res = renderNamumark("[include(틀:인사, 이름=스위프트)] [include(틀:순환)]", {
      resolveInclude: (t) => templates[t] ?? null,
    });
    expect(res.html).toContain("안녕, <strong>스위프트</strong>!");
    expect(res.html).toContain("순환 또는 중첩 제한");
  });

  it("detects #redirect and #넘겨주기 directives", () => {
    const r1 = renderNamumark("#redirect 대문");
    expect(r1.redirect).toBe("대문");
    const r2 = renderNamumark("#넘겨주기 swifitNEST");
    expect(r2.redirect).toBe("swifitNEST");
  });

  it("extracts and replaces sections accurately", () => {
    const doc = `머리글
== 문단1 ==
내용1
=== 문단1-1 ===
하위내용
== 문단2 ==
내용2`;
    expect(extractSection(doc, 1)).toBe("== 문단1 ==\n내용1\n=== 문단1-1 ===\n하위내용");
    expect(extractSection(doc, 2)).toBe("=== 문단1-1 ===\n하위내용");
    const updated = replaceSection(doc, 2, "=== 문단1-1 ===\n수정됨");
    expect(updated).toContain("=== 문단1-1 ===\n수정됨\n== 문단2 ==");
  });

  it("supports [[분류:이름#blur]] spoiler categories and space-indented paragraphs", () => {
    const res = renderNamumark("[[분류:일반]][[분류:스포일러#blur]]\n 들여쓰기1\n  들여쓰기2");
    expect(res.categoryRefs).toEqual([
      { name: "일반", blur: false },
      { name: "스포일러", blur: true },
    ]);
    expect(res.html).toContain('class="nm-indent" style="padding-left: 1.40em"');
    expect(res.html).toContain('class="nm-indent" style="padding-left: 2.80em"');
  });

  it("supports #!if template conditionals and #!wiki dark-style", () => {
    const templates: Record<string, string> = {
      "틀:조건부": `{{{#!if 상태 == "완료"
완료됨!
}}}
{{{#!if 비고 != null
비고: @비고@
}}}
{{{#!if 상태 == "대기"
숨겨져야함
}}}`,
    };
    const res = renderNamumark(
      `[include(틀:조건부, 상태=완료, 비고=정상)]
{{{#!wiki style="background-color: #ffffff; color: #111111;" dark-style="background-color: #1a1a1a; color: #eeeeee;"
다크스타일 블록
}}}`,
      { resolveInclude: (t) => templates[t] ?? null },
    );
    expect(res.html).toContain("완료됨!");
    expect(res.html).toContain("비고: 정상");
    expect(res.html).not.toContain("숨겨져야함");
    expect(res.html).toContain("nm-wiki-dark-bg");
    expect(res.html).toContain("--nm-wd-bg: #1a1a1a");
  });

  it("supports table <^>, <v>, <rowtextalign>, <tabletextalign> and video/category-count macros", () => {
    const src = `||<tabletextalign=center><^> 상단 ||<v> 하단 ||
||<rowtextalign=right> 오른쪽 || 오른쪽2 ||
[now] [pagecount(분류:테스트)] [vimeo(123456)] [nico(sm9999)]`;
    const res = renderNamumark(src, {
      getCategoryCount: (c) => (c === "테스트" ? 7 : 0),
    });
    expect(res.html).toContain("vertical-align: top");
    expect(res.html).toContain("vertical-align: bottom");
    expect(res.html).toContain("text-align: center");
    expect(res.html).toContain("text-align: right");
    expect(res.html).toContain(">7<");
    expect(res.html).toContain("player.vimeo.com/video/123456");
    expect(res.html).toContain("embed.nicovideo.jp/watch/sm9999");
  });

  it("supports theme=light/dark & bgcolor on images, YouTube start/width options, and escaped commas in [include]", () => {
    const templates: Record<string, string> = {
      "틀:쉼표": "메시지: @msg@",
    };
    const res = renderNamumark(
      `[[파일:https://example.com/a.png|theme=dark&bgcolor=#ffffff&width=200]]
[youtube(dQw4w9WgXcQ, width=560, start=30, end=90)]
[include(틀:쉼표, msg=하나\\, 둘\\, 셋)]`,
      { resolveInclude: (t) => templates[t] ?? null },
    );
    expect(res.html).toContain("nm-theme-dark");
    expect(res.html).toContain("background-color: #ffffff");
    expect(res.html).toContain("max-width: 560px");
    expect(res.html).toContain("embed/dQw4w9WgXcQ?start=30&end=90");
    expect(res.html).toContain("메시지: 하나, 둘, 셋");
  });

  it("supports inline #!if (with numeric ops), #!folding inside tables, keepall, escaped pipes, anchor redirects, dual-color ruby, and vimeo width", () => {
    const templates: Record<string, string> = {
      "틀:등급": `||<keepall> 등급 || {{{#!if score >= 90\n우수\n}}}{{{#!if score < 90\n보통\n}}} ||
|| 파이프 \\|\\| 유지 || {{{#!folding 더보기\n숨겨진 내용\n}}} ||`,
    };
    const res = renderNamumark(
      `[include(틀:등급, score=95)]
[ruby(漢字, ruby=한자, color=#111111,#eeeeee)]
[vimeo(987654, width=480)]`,
      { resolveInclude: (t) => templates[t] ?? null },
    );
    expect(res.html).toContain("nm-keepall");
    expect(res.html).toContain("우수");
    expect(res.html).not.toContain("보통");
    expect(res.html).toContain("파이프 || 유지");
    expect(res.html).toContain("nm-folding");
    expect(res.html).toContain("nm-dual-color");
    expect(res.html).toContain("max-width: 480px");

    const redir = renderNamumark("#redirect 나무위키#s-2.1");
    expect(redir.redirect).toBe("나무위키#s-2.1");
    expect(redir.links).toEqual(["나무위키"]);
    expect(redir.html).toContain("#s-2.1");
  });
});
