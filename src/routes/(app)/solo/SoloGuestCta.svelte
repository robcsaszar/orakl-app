<script lang="ts">
  import Button from "@/lib/components/ui/Button.svelte";
  import Card from "@/lib/components/ui/Card.svelte";
  import Icon from "@/lib/components/ui/Icon.svelte";
  import type { Snippet } from 'svelte';
  import { cn } from 'tailwind-variants';

  interface Props {
    headline?: string;
    subline?: string;
    claimId?: string | null;
    // WHY: docs/adr/0044-route-and-page-rules.md
    leaderboards: boolean;
    ternaryCta?: Snippet;
    class?: string;
  }

  let {
    headline = "Playing as a guest",
    subline = "Sign in to unseal the full trial.",
    claimId = null,
    leaderboards,
    ternaryCta = undefined,
    class: className = "",
  }: Props = $props();

  const q = $derived(claimId ? `?soloClaim=${encodeURIComponent(claimId)}` : "");
  const loginHref = $derived(`/login${q}`);
  const signupHref = $derived(`/signup${q}`);

  // WHY: docs/adr/0044-route-and-page-rules.md
  const perks = $derived([
    ...(leaderboards ? ["Global, weekly, and per-category leaderboards"] : []),
    "Every category, no caps",
    "Difficulty targeting and longer trials",
    "Endless survival mode",
    "Curator-crafted questions",
  ]);
</script>

<Card variant="mezzanine" padding="lg" class={cn("relative isolate flex-1 overflow-hidden", className)}>
  <span class="size-md text-secondary/10 md:text-secondary/20 absolute -right-8 -top-8 z-0" aria-hidden="true"><Icon name="sun-detail" usage="app.solo-cta-sun-detail" size="fill" /></span>
  <div class="z-10 flex flex-col gap-4">
    <div class="flex flex-col gap-2">
      <h2 class="text-xl font-bold flex items-start gap-2"><Icon name="sun" usage="app.solo-cta-headline" class="shrink-0" size="xl" />{headline}</h2>
      <p class="text-foreground-darker">{subline}</p>
    </div>
    <ul class="flex flex-col gap-2 text-sm">
      {#each perks as perk (perk)}
        <li class="flex items-center gap-2">
          <Icon name="star" usage="app.solo-cta-perk" class="shrink-0" size="xs" />
          {perk}
        </li>
      {/each}
    </ul>
    <div class="flex flex-wrap gap-2">
      <Button href={signupHref} variant="primary">
        Create account
      </Button>
      <Button href={loginHref} variant="secondary">
        Sign in
      </Button>
      {#if ternaryCta}
        <div class="flex items-center gap-2">
          <span class="text-sm text-foreground-darker">or</span>
          {@render ternaryCta()}
        </div>
      {/if}
    </div>
  </div>
</Card>
