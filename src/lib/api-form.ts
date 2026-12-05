import type { ActionResult, SubmitFunction } from "@sveltejs/kit";
import { applyAction } from "$app/forms";

// WHY: docs/adr/0035-access-gates-and-api-runtime.md
export async function settleApiResult(
  result: ActionResult,
  update: () => Promise<void>,
): Promise<void> {
  await update();
  if (result.type === "success" || result.type === "failure") {
    await applyAction(result);
  }
}

export const apiSubmit: SubmitFunction =
  () =>
  ({ result, update }) =>
    settleApiResult(result, update);
