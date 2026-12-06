/**
 * Solana Actions (Blinks), spec v2.x. We implement the few types we use rather
 * than add @solana/actions (D31). Header values mirror @solana/actions 1.6.6's
 * ACTIONS_CORS_HEADERS / createActionHeaders.
 */
export const ACTION_VERSION = "2.4";
export const SOLANA_MAINNET_CAIP2 = "solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp";

/** Only for Action routes and /actions.json: any origin may call them (blink clients). */
export const ACTION_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "Access-Control-Expose-Headers": "X-Action-Version, X-Blockchain-Ids",
  "X-Action-Version": ACTION_VERSION,
  "X-Blockchain-Ids": SOLANA_MAINNET_CAIP2,
};

export interface ActionParameter {
  name: string;
  label?: string;
  required?: boolean;
  type?: "text" | "number";
  pattern?: string;
  patternDescription?: string;
  min?: number;
  max?: number;
}

export interface LinkedAction {
  type: "transaction";
  href: string;
  label: string;
  parameters?: ActionParameter[];
}

export interface ActionGetResponse {
  type: "action";
  icon: string;
  title: string;
  description: string;
  label: string;
  disabled?: boolean;
  error?: { message: string };
  links?: { actions: LinkedAction[] };
}

export interface ActionPostResponse {
  type: "transaction";
  transaction: string;
  message?: string;
  links?: {
    next: {
      type: "inline";
      action: { type: "completed"; icon: string; title: string; description: string; label: string };
    };
  };
}

export const actionJson = (body: unknown, status = 200, extra?: Record<string, string>) =>
  Response.json(body, { status, headers: { ...ACTION_HEADERS, ...extra } });

/**
 * Spec errors are `{ message }`. We add our usual `{ error: { code, message } }`
 * too (clients must tolerate extra fields).
 */
export const actionError = (status: number, code: string, message: string) =>
  actionJson({ message, error: { code, message } }, status);

export const actionOptions = () => new Response(null, { status: 204, headers: ACTION_HEADERS });
