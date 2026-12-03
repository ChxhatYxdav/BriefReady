export interface SampleRequest {
  id: string;
  title: string;
  shortLabel: string;
  text: string;
}

/** Three realistic client requests for testing vague, detailed, and conflicting briefs. */
export const SAMPLE_REQUESTS: readonly SampleRequest[] = [
  {
    id: "bakery-vague",
    title: "Vague Bakery Request",
    shortLabel: "Vague bakery",
    text: "Hi! We need a modern website built quickly for our boutique bakery. Needs a menu, contact form, and maybe online ordering later. Let us know when you can start!",
  },
  {
    id: "agency-detailed",
    title: "Detailed Studio Redesign",
    shortLabel: "Detailed scope",
    text: "We are refreshing our architecture studio website to generate residential consultation leads. Confirmed pages: Home, Projects, Studio, and Contact. Required features: filterable project gallery and a consultation request form. Our marketing coordinator will supply all final copy and photography by October 20. Budget is capped at $6,500 and we need launch by November 15. Your team handles build and staging deployment; we manage DNS and domain transfer. Done means mobile QA passed and client sign-off on staging.",
  },
  {
    id: "bistro-conflicting",
    title: "Conflicting Chat Thread",
    shortLabel: "Conflicting chat",
    text: "Hey, opening our second bistro location! Keep it super simple—just a 1-page landing site with our address and a simple contact form. Actually, we also definitely need separate pages for Home, Menu, Private Dining, Gallery, and Reservations. Need this live ASAP, though our grand opening isn't until December 12. Let's make it look modern and clean, etc.",
  },
] as const;
