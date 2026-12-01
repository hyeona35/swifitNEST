import type { Metadata } from "next";
import { WikiDocumentView } from "@/components/WikiDocumentView";
import { decodeWikiSlug } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ title: string[] }>;
  searchParams: Promise<{ rev?: string; noredirect?: string; from?: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { title: segments } = await params;
  const title = decodeWikiSlug(segments);
  return {
    title,
    description: `${title} — swifitNEST 위키 문서`,
  };
}

export default async function DocumentPage({ params, searchParams }: PageProps) {
  const { title: segments } = await params;
  const sp = await searchParams;
  const title = decodeWikiSlug(segments);
  const revNum = sp.rev ? Number(sp.rev) : null;

  return (
    <WikiDocumentView
      title={title}
      requestedRev={revNum && Number.isInteger(revNum) ? revNum : null}
      noRedirect={sp.noredirect === "1"}
      redirectedFrom={sp.from || null}
    />
  );
}
