import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";

export default function ReviewPage() {
  return (
    <EmptyAnalysisState
      heading="No request reviewed yet"
      description="Paste a client request on the Request screen and click Analyse to inspect confirmed, unclear, and missing points alongside the original wording."
    />
  );
}
