import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface EmptyAnalysisStateProps {
  heading: string;
  description: string;
}

/** Shared empty state shown on Review, Brief, and Questions before an analysis exists. */
export function EmptyAnalysisState({
  heading,
  description,
}: EmptyAnalysisStateProps) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 items-center px-6 py-16 sm:px-8">
      <Card className="w-full">
        <CardContent className="space-y-5 p-8">
          <h1 className="font-headline text-3xl font-semibold text-on-surface">
            {heading}
          </h1>
          <p className="text-sm leading-relaxed text-on-surface-variant">
            {description}
          </p>
          <Button asChild>
            <Link href="/">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Go to Request Screen
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
