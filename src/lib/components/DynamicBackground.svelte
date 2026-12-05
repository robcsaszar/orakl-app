<script lang="ts">
  import { onMount } from "svelte";
  import { showSky, skyKeyAt, skyLab } from "@/lib/sky-colours-lab.svelte";

  onMount(() => {
    const shown = () => skyLab.showing ?? document.documentElement.dataset.skyPhase;

    showSky(skyKeyAt(new Date().getHours()));

    const interval = setInterval(() => {
      const key = skyKeyAt(new Date().getHours());
      if (key !== shown()) showSky(key);
    }, 30000);

    return () => clearInterval(interval);
  });
</script>
