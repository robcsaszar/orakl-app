import { toast } from "./toast.js";

// WHY: docs/adr/0039-privacy-billing-and-moderation-rules.md
export function showModeratedCloseNotice(): void {
  toast.info("Orakl closed your lobby. Nothing from this session was saved.", {
    id: "lobby-moderated",
    duration: 8000,
  });
}
