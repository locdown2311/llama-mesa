<script setup>
defineProps({ mesa: Object });
const cores = ["bg-yellow-200", "bg-pink-200", "bg-green-200"];
</script>
<template>
  <div class="flex gap-2 flex-wrap mt-4">
    <div v-for="(p, i) in mesa.postits" :key="p.id"
      :class="[cores[i % 3], i % 2 ? 'rotate-1' : '-rotate-1']"
      class="rounded p-2 max-w-48 text-sm shadow">
      {{ p.texto }}<small class="block text-neutral-600">— {{ p.autor }}</small>
    </div>
  </div>
</template>
