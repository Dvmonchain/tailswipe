import { actionJson, actionOptions } from "@/lib/blinks/spec";

/**
 * /actions.json: tells blink clients that a Tailswipe token page link
 * (e.g. shared on X) has a matching Action. Query params (?pool=) are carried over.
 */
export function GET() {
  return actionJson({
    rules: [
      { pathPattern: "/token/*", apiPath: "/api/actions/buy/*" },
      { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
    ],
  });
}

export const OPTIONS = actionOptions;
