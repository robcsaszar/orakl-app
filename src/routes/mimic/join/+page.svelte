<script lang="ts">
  import { page } from "$app/state";
  import { JOIN_ERROR_COPY, setQuizSession } from "@/lib/svelte/quizSession.svelte.js";
  import { MockQuizSession } from "@/lib/svelte/mockQuizSession.svelte.js";
  import { toast } from "@/lib/toast.js";
  import JoinPage from "@/routes/(game)/join/JoinPage.svelte";

  const session = new MockQuizSession();
  setQuizSession(session);

  // WHY: docs/adr/0044-route-and-page-rules.md
  let toasted: string | null = null;
  $effect(() => {
    const state = page.url.searchParams.get("joinerr");
    if (state === "blocked") {
      session.error = JOIN_ERROR_COPY.device_blocked;
    } else if (state === "device") {
      session.error = JOIN_ERROR_COPY.device_in_lobby;
    } else if (state === "failed") {
      session.error = JOIN_ERROR_COPY.failed;
    } else if (state === "full") {
      session.error = "";
      if (toasted !== "full") toast.info(JOIN_ERROR_COPY.lobby_full);
    } else {
      session.error = "";
    }
    toasted = state;
  });
</script>

<JoinPage />
