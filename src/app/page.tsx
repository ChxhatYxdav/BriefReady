import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export default function RequestPage() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-6 py-16 sm:px-8 md:py-24">
      <div className="mb-10">
        <Badge variant="neutral" className="mb-4">
          Phase 1 Setup Ready
        </Badge>
        <h1 className="font-headline text-4xl font-medium tracking-tight text-on-surface md:text-5xl leading-[1.12]">
          Turn a messy request into a clear brief
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-on-surface-variant md:text-lg">
          BriefReady separates confirmed client requirements from unclear wording
          and missing decisions before work begins.
        </p>
      </div>

      <Card>
        <CardContent className="space-y-4">
          <p className="text-sm text-on-surface-variant">
            Project setup, Sahara Warm Minimalism theme, routes, and Zod schemas
            are configured. The full Request input form arrives in Phase 4.
          </p>
          <div className="flex flex-wrap gap-3">
            <Button asChild>
              <Link href="/review">Check Review Route</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link href="/brief">Check Brief Route</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link href="/questions">Check Questions Route</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
