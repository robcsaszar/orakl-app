<script lang="ts">
  import { CREDIT_LICENCE_LABEL, isHttpsUrl, type MediaCredit } from "@orakl/shared";
  import Link from "$lib/components/ui/Link.svelte";

  interface Props {
    credit?: MediaCredit;
    questionId?: string;
    variant?: "default" | "display";
  }

  let { credit, questionId, variant = "default" }: Props = $props();

  const licenceText = $derived(
    credit && (credit.licence === "own" ? "Uploader's own" : CREDIT_LICENCE_LABEL[credit.licence]),
  );
  // WHY: docs/adr/0042-interface-component-rules.md
  const httpsHref = (url: string | undefined): string | undefined =>
    url && isHttpsUrl(url) ? new URL(url).href : undefined;
  const tapClass = "inline-flex min-h-11 shrink-0 items-center";
  const licenceHref = $derived(httpsHref(credit?.licenceUrl));
  const sourceHref = $derived(httpsHref(credit?.sourceUrl));
</script>

{#if variant === "display"}
  {#if credit}
    <p data-image-credit class="text-center text-xl text-foreground-darker lg:text-2xl">
      {#if credit.author}{credit.author} · {/if}{licenceText}
    </p>
  {/if}
{:else if credit || questionId}
  <p data-image-credit class="flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 text-xs text-foreground-darker">
    {#if credit}
      {#if credit.author}
        <span class="min-w-0 break-words" data-tooltip={credit.author}>{credit.author}</span>
        <span aria-hidden="true">·</span>
      {/if}
      {#if licenceHref}
        <Link href={licenceHref} intent="inline" content="inline" class={tapClass}>{licenceText}</Link>
      {:else}
        <span class="shrink-0">{licenceText}</span>
      {/if}
      {#if sourceHref}
        <span aria-hidden="true">·</span>
        <Link href={sourceHref} intent="inline" content="inline" class={tapClass}>Source</Link>
      {/if}
    {/if}
    {#if questionId}
      {#if credit}<span aria-hidden="true">·</span>{/if}
      <Link
        href={`/report-image?question=${encodeURIComponent(questionId)}`}
        target="_blank"
        rel="noopener noreferrer"
        class={tapClass}
      >Report</Link>
    {/if}
  </p>
{/if}
