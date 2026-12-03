import { EmptyAnalysisState } from "@/components/EmptyAnalysisState";

export default function QuestionsPage() {
  return (
    <EmptyAnalysisState
      heading="No client questions generated yet"
      description="Paste and analyse a client request first to generate a prioritized list of questions for unclear and missing decisions."
    />
  );
}
