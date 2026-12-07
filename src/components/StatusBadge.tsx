import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  ORIGIN_LABELS,
  type BriefFieldOrigin,
  type ChecklistOrigin,
  type PointOrigin,
  type PointStatus,
  type QuestionOrigin,
} from "@/lib/schemas";

/**
 * Renders a point status badge with both an accessible icon and explicit text
 * so status is never communicated by color alone.
 */
export function PointStatusBadge({ status }: { status: PointStatus }) {
  if (status === "Confirmed") {
    return (
      <Badge variant="confirmed">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Confirmed</span>
      </Badge>
    );
  }

  if (status === "Partially Specified") {
    return (
      <Badge variant="unclear">
        <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Partially Specified</span>
      </Badge>
    );
  }

  return (
    <Badge variant="missing">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Missing</span>
    </Badge>
  );
}

export function ConflictBadge() {
  return (
    <Badge variant="conflict">
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Possible conflict</span>
    </Badge>
  );
}

type AnyOrigin =
  | PointOrigin
  | BriefFieldOrigin
  | ChecklistOrigin
  | QuestionOrigin;

/** Renders provenance labels such as "Edited by you", "Added by you", or "Client clarification". */
export function ProvenanceBadge({ origin }: { origin: AnyOrigin }) {
  if (
    origin === "client_quote" ||
    origin === "vague_flag" ||
    origin === "missing_check" ||
    origin === "generated" ||
    origin === "to_be_confirmed"
  ) {
    return null;
  }

  const label = ORIGIN_LABELS[origin];
  return (
    <Badge
      variant={origin === "chosen_by_you" ? "conflict" : "neutral"}
      className="font-medium"
    >
      {label}
    </Badge>
  );
}
