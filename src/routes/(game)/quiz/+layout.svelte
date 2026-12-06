<script lang="ts">
import { buildAvatarGroups } from "@orakl/shared";
  import { onDestroy, onMount } from "svelte";
  import { goto } from "$app/navigation";
  import { page } from "$app/state";
  import { QuizSession, setQuizSession } from "@/lib/svelte/quizSession.svelte.js";
  import { journeyState, routeForPhase } from "@orakl/shared";
  import { headerActionState } from "@/lib/header-action-state.svelte.js";
  
  import QuizAvatarDialog from "../QuizAvatarDialog.svelte";
  import CuratorToolboxFab from "./CuratorToolboxFab.svelte";
  import CuratorToolboxDrawer from "./CuratorToolboxDrawer.svelte";
  import { registerToolboxRail } from "./toolbox-rail.svelte.js";
  import Card from "$lib/components/ui/Card.svelte";
  import type { Snippet } from "svelte";
  import { toast } from "@/lib/toast.js";
  import { showModeratedCloseNotice } from "@/lib/moderated-notice.js";

  let {
    data,
    children,
  }: {
    data: import("./$types").LayoutData;
    children: Snippet;
  } = $props();

  const session = new QuizSession();
  setQuizSession(session);

  // WHY: docs/adr/0044-route-and-page-rules.md
  // svelte-ignore state_referenced_locally
  const { membership, phase, lobby, avatars, emotesEnabled, emotePacks, playerId, isCurator, archived } =
    data;
  session.membership = membership;
  session.phase = phase;
  session.emotesEnabled = emotesEnabled;
  session.emotePacks = emotePacks;
  session.isCurator = isCurator;

  // WHY: docs/adr/0044-route-and-page-rules.md
  const showToolbox = $derived(isCurator && page.url.pathname !== "/quiz/lobby");
  const pendingCount = $derived(
    session.players.filter((p) => p.status === "pending").length,
  );

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (showToolbox) return registerToolboxRail(session);
  });

  if (avatars?.length) {
    session.dbAvatars = avatars;
    session.avatarGroups = buildAvatarGroups(avatars);
  }

  // WHY: docs/adr/0044-route-and-page-rules.md
  const codeFromUrl = page.url.searchParams.get("code");
  if (codeFromUrl) session.lobbyCode = codeFromUrl.trim().toLowerCase();

  if (lobby) {
    session.quizName = lobby.quizName;
    session.description = lobby.description;
    session.lobbyCategories = lobby.categories;
    session.lobbySeasons = lobby.seasons;
    session.lobbyDifficulty = lobby.difficulty;
  }

  // WHY: docs/adr/0044-route-and-page-rules.md
  session.seedLobbyRoster({
    playerId,
    players: lobby?.players,
    accessMode: lobby?.accessMode,
    maxPlayers: lobby?.maxPlayers,
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (archived) return;
    // WHY: docs/adr/0044-route-and-page-rules.md
    if (
      session.isReconnecting ||
      session.wasRemoved ||
      session.connectionLost ||
      (!isCurator && session.lobbyClosed)
    )
      return;
    // WHY: docs/adr/0044-route-and-page-rules.md
    const target =
      isCurator && (session.phase === "role_selection" || session.curatorEditing)
        ? "/curator/create"
        : routeForPhase(
            isCurator ? "curator" : "player",
            session.membership,
            session.phase,
          );
    if (page.url.pathname !== target) goto(target);
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    headerActionState.phase = journeyState(session.membership, session.phase);
  });

  let reconnectingToastId: string | number | undefined;

  $effect(() => {
    if (session.isReconnecting) {
      reconnectingToastId = toast.loading("Reconnecting... Restoring your session.", { duration: Infinity });
    } else if (reconnectingToastId !== undefined) {
      toast.dismiss(reconnectingToastId);
      reconnectingToastId = undefined;
    }
    return () => {
      if (reconnectingToastId !== undefined) toast.dismiss(reconnectingToastId);
    };
  });

  $effect(() => {
    if (session.wasRemoved) {
      toast.error("You were removed from this lobby. Redirecting...", { duration: 3500 });
    }
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (session.error) toast.error(session.error);
  });

  onMount(() => {
    if (archived) return;
    session.init({
      isLoggedIn: data.isLoggedIn,
      profileAvatarId: data.profileAvatarId,
      profileEmoteIds: data.profileEmoteIds,
      playerId: data.playerId,
      isCurator: data.isCurator,
      curatorNickname: data.curatorNickname,
      curatorAvatarId: data.curatorAvatarId,
    });
  });

  onDestroy(() => session.destroy());

  // WHY: docs/adr/0044-route-and-page-rules.md
  function reconnectIfVisible() {
    if (!archived && document.visibilityState === "visible") session.reconnectNow();
  }

  function reconnectIfOnline() {
    if (!archived) session.reconnectNow();
  }

  function reconnectIfRestored(e: PageTransitionEvent) {
    if (!archived && e.persisted) session.reconnectNow();
  }

  $effect(() => {
    if (session.wasRemoved) {
      const t = setTimeout(() => {
        window.location.href = "/join";
      }, 3000);
      return () => clearTimeout(t);
    }
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (session.lobbyClosed && !isCurator) {
      window.location.href = session.lobbyEndedReason
        ? `/closed?reason=${encodeURIComponent(session.lobbyEndedReason)}`
        : "/closed";
    }
  });

  $effect(() => {
    if (session.lobbyClosed && isCurator && session.lobbyEndedReason === "moderated") {
      showModeratedCloseNotice();
    }
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (session.curatorEditing && !isCurator) {
      toast.info("The curator is setting up the quiz.", { duration: 6000 });
    }
  });

  // WHY: docs/adr/0044-route-and-page-rules.md
  $effect(() => {
    if (session.connectionLost) {
      toast.error(
        isCurator
          ? "Connection lost. Returning you to the create screen."
          : "Connection lost. Returning you to the join screen.",
        { duration: 3500 },
      );
      const t = setTimeout(() => {
        window.location.href = isCurator ? "/curator/create" : "/join";
      }, 3000);
      return () => clearTimeout(t);
    }
  });
</script>

<svelte:document onvisibilitychange={reconnectIfVisible} />
<svelte:window ononline={reconnectIfOnline} onpageshow={reconnectIfRestored} />

<QuizAvatarDialog />

{@render children()}

{#if showToolbox}
  <CuratorToolboxFab {pendingCount} />
  <CuratorToolboxDrawer {session} />
{/if}
