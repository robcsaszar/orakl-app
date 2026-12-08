<script lang="ts">
import { ROLE_HIERARCHY } from "@orakl/shared";
import type { UserRole } from "@orakl/shared";
  import { invalidateAll } from "$app/navigation";
  import Badge from "$lib/components/ui/Badge.svelte";
  import Button from "$lib/components/ui/Button.svelte";
  import Card from "$lib/components/ui/Card.svelte";
  import Checkbox from "$lib/components/ui/Checkbox.svelte";
  import Switch from "$lib/components/ui/Switch.svelte";
  import type { FlagRow } from "@orakl/protocol";
  
  import { toast } from "@/lib/toast";

  let {
    title,
    hint,
    flags,
    toggleable = false,
    targetable = false,
  }: {
    title: string;
    hint: string;
    flags: FlagRow[];
    toggleable?: boolean;
    targetable?: boolean;
  } = $props();

  const ALL_ROLES = Object.keys(ROLE_HIERARCHY) as UserRole[];

  let pending = $state<string | null>(null);
  let editing = $state<string | null>(null);
  let draftRoles = $state<UserRole[]>([]);
  // WHY: docs/adr/0031-feature-flag-rules.md
  let optimistic = $state<Record<string, boolean>>({});

  const switchedOn = (flag: FlagRow) =>
    optimistic[flag.name] ?? flag.state === "on";

  function openRoles(flag: FlagRow) {
    editing = flag.name;
    draftRoles = [...(flag.roles ?? [])];
  }

  function toggleRole(role: UserRole) {
    draftRoles = draftRoles.includes(role)
      ? draftRoles.filter((r) => r !== role)
      : [...draftRoles, role];
  }

  async function saveRoles(flag: FlagRow) {
    // WHY: docs/adr/0031-feature-flag-rules.md
    const saved = await setEnabled(flag, flag.state === "on", {
      roles: draftRoles.length > 0 ? draftRoles : null,
    });
    if (saved) editing = null;
  }

  // WHY: docs/adr/0031-feature-flag-rules.md
  const readOnly = (flag: FlagRow) => flag.tier === "build";

  function tone(flag: FlagRow): "success" | "info" | "neutral" {
    if (flag.state !== "on" || flag.roles?.length === 0) return "neutral";
    return flag.roles ? "info" : "success";
  }

  function stateLabel(flag: FlagRow): string {
    if (readOnly(flag)) return flag.state === "on" ? "In build" : "Excluded";
    if (flag.state === "rules") return "Rule-based";
    if (flag.state === "off") return "Off";
    // WHY: docs/adr/0031-feature-flag-rules.md
    if (flag.roles?.length === 0) return "On for no roles";
    return flag.roles ? `On for ${flag.roles.join(", ")}` : "On";
  }

  function scopeLabel(flag: FlagRow, enabled: boolean): string {
    if (!enabled) return "off";
    const roles = flag.roles;
    return roles?.length ? `on for ${roles.join(", ")}` : "on";
  }

  const sourceLabel = (flag: FlagRow) =>
    flag.source === "env"
      ? "environment"
      : flag.source === "database"
        ? "database"
        : "";

  // WHY: docs/adr/0031-feature-flag-rules.md
  function blockedReason(flag: FlagRow): string | null {
    if (!toggleable && !targetable) return null;
    if (flag.source === "env")
      return "Set by an environment override; the database cannot change it.";
    if (flag.state === "rules")
      return "Defined by a code rule. Switching it here would replace that rule.";
    if (flag.roles?.length === 0)
      return "Its role list is empty or unreadable, so it reaches nobody. Fix the row in the database.";
    return null;
  }

  async function setEnabled(
    flag: FlagRow,
    enabled: boolean,
    extra: { roles?: UserRole[] | null } = {},
  ): Promise<boolean> {
    // WHY: docs/adr/0031-feature-flag-rules.md
    if (pending) return false;
    pending = flag.name;
    try {
      const res = await fetch("/api/admin/feature-flags", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ flag: flag.name, enabled, ...extra }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        toast.error(body?.error ?? "Could not change that flag.");
        return false;
      }
      if (extra.roles !== undefined) toast.success(`${flag.name} targeting saved.`);
      await invalidateAll();
      return true;
    } catch {
      toast.error("Could not reach the server.");
      return false;
    } finally {
      pending = null;
    }
  }

  const UNDO_MS = 10_000;

  // WHY: docs/adr/0031-feature-flag-rules.md
  async function flip(flag: FlagRow, next: boolean, undoing = false) {
    // WHY: docs/adr/0031-feature-flag-rules.md
    if (pending) {
      toast.error("Another change is still saving. Try that again shortly.");
      return;
    }
    optimistic[flag.name] = next;
    const saved = await setEnabled(flag, next);
    delete optimistic[flag.name];
    if (!saved) return;
    const settled = `${flag.name} is now ${scopeLabel(flag, next)}.`;
    // WHY: docs/adr/0031-feature-flag-rules.md
    if (undoing) {
      toast.success(settled);
      return;
    }
    toast.success(settled, {
      duration: UNDO_MS,
      action: { label: "Undo", onClick: () => flip(flag, !next, true) },
    });
  }
</script>

<section class="flex flex-col gap-3">
  <div class="flex flex-col gap-1">
    <h2 class="text-lg font-semibold">{title}</h2>
    <p class="text-foreground-darker font-sans text-sm max-w-prose">{hint}</p>
  </div>

  <Card variant="default" padding="none" class="gap-0 overflow-hidden">
    {#if flags.length === 0}
      <p class="text-foreground-darker font-sans text-sm p-4">
        No flags in this tier.
      </p>
    {:else}
      <ul class="divide-border divide-y">
        {#each flags as flag (flag.name)}
          {@const blocked = blockedReason(flag)}
          <li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 p-4">
            <div class="flex min-w-0 flex-col gap-1">
              <span class="font-mono text-sm">{flag.name}</span>
              <span class="text-foreground-darker font-sans text-sm">
                {flag.description}
              </span>
              {#if blocked}
                <span class="text-foreground-darker font-sans text-xs">
                  {blocked}
                </span>
              {/if}
              {#if flag.power}
                <span class="text-foreground-darker font-sans text-xs">
                  Also needs the <span class="font-mono">{flag.power}</span> power,
                  so on alone is not enough.
                </span>
              {/if}
            </div>
            <div class="flex shrink-0 items-center gap-3">
              {#if sourceLabel(flag)}
                <span class="text-foreground-darker font-sans text-xs">
                  {sourceLabel(flag)}
                </span>
              {/if}
              <Badge variant="status" tone={tone(flag)}>{stateLabel(flag)}</Badge>
              {#if targetable && !blocked}
                <Button
                  variant="ghost"
                  intent="compact"
                  iconAfter="expand" iconUsage="app.flag-roles-toggle"
                  aria-expanded={editing === flag.name}
                  aria-controls="{flag.name}-roles"
                  onclick={() =>
                    editing === flag.name ? (editing = null) : openRoles(flag)}
                >
                  {editing === flag.name ? "Done" : "Roles"}
                </Button>
              {/if}
              <!-- WHY: docs/adr/0031-feature-flag-rules.md -->
              {#if flag.state !== "rules"}
                <Switch
                  label={flag.name}
                  checked={switchedOn(flag)}
                  disabled={!(toggleable || targetable) ||
                    blocked !== null ||
                    pending !== null}
                  onchange={(next) => flip(flag, next)}
                />
              {/if}
            </div>

            {#if editing === flag.name}
              <div class="w-full" id="{flag.name}-roles">
                <Card variant="mezzanine" padding="sm" class="gap-2">
                  <p class="text-foreground-darker font-sans text-sm">
                    On for the ticked roles only. Tick none to reach everyone.
                    To reach nobody, switch the flag off instead.
                  </p>
                  <div class="grid grid-cols-2 gap-1 sm:grid-cols-3">
                    {#each ALL_ROLES as role (role)}
                      <Checkbox
                        id="{flag.name}-role-{role}"
                        label={role}
                        size="sm"
                        checked={draftRoles.includes(role)}
                        onchange={() => toggleRole(role)}
                      />
                    {/each}
                  </div>
                  <div class="flex gap-2">
                    <Button
                      variant={pending ? "disabled" : "secondary"}
                      intent="compact"
                      loading={pending === flag.name}
                      onclick={() => saveRoles(flag)}
                    >
                      Save roles
                    </Button>
                    <Button
                      variant="ghost"
                      intent="compact"
                      onclick={() => (editing = null)}
                    >
                      Cancel
                    </Button>
                  </div>
                </Card>
              </div>
            {/if}
          </li>
        {/each}
      </ul>
    {/if}
  </Card>
</section>
