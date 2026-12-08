import { ManageImportPageSchema } from "@orakl/protocol";
import { pageData } from "@/lib/page-data";
import type { PageLoad } from "./$types";

// WHY: docs/adr/0044-route-and-page-rules.md
export const load: PageLoad = async ({ fetch }) => {
  await pageData(
    await fetch("/api/pages/manage/import"),
    ManageImportPageSchema,
  );
};
