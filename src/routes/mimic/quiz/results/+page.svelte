<script lang="ts">
  import type { PageData } from "./$types";
  import RealPage from "@/routes/(game)/quiz/results/+page.svelte";

  let { data }: { data: PageData } = $props();
</script>

<RealPage data={data as any} />
