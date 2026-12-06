<script lang="ts">
  import RealPage from "@/routes/(app)/solo/setup/+page.svelte";

  // WHY: docs/adr/0044-route-and-page-rules.md
  let { data } = $props();
</script>

<RealPage {data} />
