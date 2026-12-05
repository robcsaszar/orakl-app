<script lang="ts">
  import { GAME } from "data/game.settings.js";
  import type { DifficultyFilter } from "data/game.settings.js";
  import RadioGroup from "$lib/components/ui/RadioGroup.svelte";
  import Icon from '@/lib/components/ui/Icon.svelte';
  import { cn } from 'tailwind-variants';

  let {
    value = $bindable<DifficultyFilter>("all"),
    name = "difficulty",
    description,
    lockedOptions,
    onLocked,
  }: {
    value?: DifficultyFilter;
    name?: string;
    description?: string;
    lockedOptions?: readonly DifficultyFilter[];
    onLocked?: (option: DifficultyFilter) => void;
  } = $props();

  const flameCount: Record<string, number> = { easy: 1, medium: 2, hard: 3 };

</script>

<RadioGroup
  options={GAME.roundConfig.difficultyOptions}
  bind:selected={value!}
  {name}
  legend="Difficulty"
  {description}
  {lockedOptions}
  {onLocked}
>
  {#snippet optionLabel(d)}
    {#if d === "all"}
      <span aria-hidden="true"><Icon usage="game.difficulty-any" name="shuffle" size="md" /></span>
    {:else}
      <span aria-hidden="true" class="flex gap-0.5">
        {#each Array(flameCount[d]) as _}
          <Icon usage="game.difficulty-level" name="difficulty" size="md" />
        {/each}
      </span>

    {/if}
    <span class="sr-only">
      {d === "all" ? "All difficulties" : d.charAt(0).toUpperCase() + d.slice(1)}
    </span>
  {/snippet}
</RadioGroup>
