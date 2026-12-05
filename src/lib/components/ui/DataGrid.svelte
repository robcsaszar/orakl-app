<script lang="ts" generics="Row">
  // WHY: docs/adr/0042-interface-component-rules.md
  import type { Snippet } from "svelte";
  import { MediaQuery } from "svelte/reactivity";
  import { SvGrid, type ColumnDef, type TableFeatures, type SvGridPassthroughProps } from "@svgrid/grid";
  import { getStorageItem, setStorageItem } from "$lib/storage";
  import Button from "./Button.svelte";
  import Card from "./Card.svelte";
  import Icon from "./Icon.svelte";
  import Select from "./Select.svelte";
  import Switch from "./Switch.svelte";
  import TableGridIcons from "./TableGridIcons.svelte";
  import TableSkeleton from "./TableSkeleton.svelte";

  let {
    data,
    columns,
    features,
    getRowId,
    label,
    height,
    empty,
    page,
    pageSize,
    total,
    hasMore,
    busy = false,
    onPageChange,
    card,
    cardHeader,
    cardDetails,
    cardDisclosureClass,
    svgrid = {},
  }: {
    data: Row[];
    columns: ColumnDef<TableFeatures, Row>[];
    features: TableFeatures;
    getRowId: (row: Row) => string;
    label: string;
    height?: number;
    empty?: string;
    page: number;
    // WHY: docs/adr/0042-interface-component-rules.md
    pageSize: number;
    total?: number;
    hasMore?: boolean;
    busy?: boolean;
    onPageChange: (page: number) => void;
    card?: Snippet<[{ row: Row }]>;
    cardHeader?: Snippet;
    cardDetails?: Snippet<[{ row: Row }]>;
    cardDisclosureClass?: string;
    svgrid?: SvGridPassthroughProps;
  } = $props();

  type SortableColumn = { value: string; label: string; accessor: (row: Row) => unknown };

  const sortableColumns = $derived.by((): SortableColumn[] => {
    const result: SortableColumn[] = [];
    for (const column of columns) {
      if (column.enableSorting === false) continue;
      if (typeof column.header !== "string") continue;
      const accessor =
        column.fieldFn ??
        (column.field ? (row: Row) => (row as Record<string, unknown>)[column.field as string] : undefined);
      if (!accessor) continue;
      result.push({ value: column.id ?? (column.field as string), label: column.header, accessor });
    }
    return result;
  });

  let sortBy = $state("none");

  function compareValues(a: unknown, b: unknown): number {
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
    if (typeof a === "boolean" && typeof b === "boolean") return a === b ? 0 : a ? 1 : -1;
    return Number(a) - Number(b);
  }

  const sortedData = $derived.by(() => {
    if (sortBy === "none") return data;
    const column = sortableColumns.find((c) => c.value === sortBy);
    if (!column) return data;
    return [...data].sort((a, b) => compareValues(column.accessor(a), column.accessor(b)));
  });

  const totalPages = $derived(
    total === undefined ? undefined : Math.max(1, Math.ceil(total / pageSize)),
  );
  const nextDisabled = $derived(
    busy || (totalPages !== undefined ? page >= totalPages : hasMore !== true),
  );
  const skeletonRows = $derived(Math.min(10, Math.max(1, data.length)));
  // WHY: docs/adr/0042-interface-component-rules.md
  const gridHeight = $derived(height ?? 56 + skeletonRows * 44 + 28);
  const emptyFirstPage = $derived(data.length === 0 && page === 1);

  let mounted = $state(false);
  const narrow = new MediaQuery("(max-width: 639px)");
  // WHY: docs/adr/0042-interface-component-rules.md
  let stored = $state<"table" | "cards" | null>(null);
  $effect(() => {
    mounted = true;
    const value = getStorageItem("orakl-table-layout");
    stored = value === "table" || value === "cards" ? value : null;
  });

  const cards = $derived(
    card !== undefined && (stored ? stored === "cards" : narrow.current),
  );

  function onSwitchChange(next: boolean) {
    stored = next ? "cards" : "table";
    setStorageItem("orakl-table-layout", stored);
  }

  function goToPage(p: number) {
    if (p < 1 || (totalPages !== undefined && p > totalPages) || p === page) return;
    onPageChange(p);
  }
</script>

{#if card && !emptyFirstPage}
  <div class="mb-3 flex items-center justify-end gap-2">
    {#if cards && cardHeader}
      <div class="mr-auto">{@render cardHeader()}</div>
    {/if}
    {#if cards && sortableColumns.length > 0}
      <Select id={`datagrid-sort-${label.replace(/\W+/g, "-").toLowerCase()}`} label="Sort by" hideLabel size="compact" bind:value={sortBy}>
        <option value="none">Sort by…</option>
        {#each sortableColumns as column (column.value)}
          <option value={column.value}>{column.label}</option>
        {/each}
      </Select>
    {/if}
    <!-- WHY: docs/adr/0042-interface-component-rules.md -->
    <button
      type="button"
      tabindex="-1"
      aria-hidden="true"
      class="cursor-pointer select-none text-sm"
      onclick={() => onSwitchChange(!cards)}
    >Show as cards</button>
    <Switch label="Show as cards" checked={cards} onchange={onSwitchChange} />
  </div>
{/if}

{#if data.length === 0}
  {#if empty}
    {#if cards && card}
      <div class="flex items-center justify-center py-8" style="min-height: {gridHeight}px">
        <p role="status" class="text-center text-sm text-foreground-darker">{empty}</p>
      </div>
    {:else}
      <Card class="sg-theme flex items-center justify-center" padding="none" style="height: {gridHeight}px">
        <p role="status" class="text-center text-sm text-foreground-darker">{empty}</p>
      </Card>
    {/if}
  {/if}
{:else if !mounted}
  <TableSkeleton rows={skeletonRows} columns={columns.length} height="{gridHeight}px" />
{:else if cards && card}
  <ul class="flex flex-col gap-3" role="list" aria-label={label}>
    {#each sortedData as row (getRowId(row))}
      <li>
        <Card padding="sm" class="gap-3">
          {@render card({ row })}
          {#if cardDetails}
            <details class="group mt-2 border-t border-border pt-2{cardDisclosureClass ? ` ${cardDisclosureClass}` : ''}">
              <summary class="flex list-none cursor-pointer items-center gap-1 py-2 text-xs text-foreground-darker [&::-webkit-details-marker]:hidden">
                <Icon
                  name="expand"
                  usage="ui.data-grid-card-expand"
                  size="xs"
                  class="transition-transform duration-200 ease-[cubic-bezier(0.4,0,0.2,1)] group-open:rotate-180 motion-reduce:transition-none"
                />
                More
              </summary>
              <div class="mt-2">
                {@render cardDetails({ row })}
              </div>
            </details>
          {/if}
        </Card>
      </li>
    {/each}
  </ul>
{:else}
  <Card class="sg-theme" padding="none" style="height: {gridHeight}px">
    <TableGridIcons>
      {#snippet children(icons)}
        <SvGrid
          {...svgrid}
          {data}
          {columns}
          {features}
          {icons}
          {getRowId}
          showPagination={false}
          containerHeight="100%"
          aria-label={label}
        />
      {/snippet}
    </TableGridIcons>
  </Card>
{/if}

{#if !emptyFirstPage}
  <div class="mt-4 flex items-center justify-center gap-3">
    <Button
      variant="outline"
      intent="compact"
      disabled={busy || page <= 1}
      onclick={() => goToPage(page - 1)}
    >Previous</Button>
    <span class="text-sm tabular-nums text-foreground-darker">
      {#if total !== undefined}
        Showing {(page - 1) * pageSize + (data.length > 0 ? 1 : 0)}–{(page - 1) * pageSize + data.length} of {total}
      {:else}
        Page {page}
      {/if}
    </span>
    <Button
      variant="outline"
      intent="compact"
      disabled={nextDisabled}
      onclick={() => goToPage(page + 1)}
    >Next</Button>
  </div>
{/if}
