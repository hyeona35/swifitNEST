import { WikiDocumentView } from "@/components/WikiDocumentView";
import { DEFAULT_FRONT_PAGE } from "@/lib/wiki-utils";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return <WikiDocumentView title={DEFAULT_FRONT_PAGE} />;
}
