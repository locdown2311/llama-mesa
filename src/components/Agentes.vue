<script setup>
defineProps({ mesa: Object });
defineEmits(["agente"]);
</script>
<template>
  <div class="flex gap-2 flex-wrap mb-4">
    <button v-for="a in mesa.agentes" :key="a.id" @click="$emit('agente', a)"
      :title="`Crachá: ${a.cracha} — toque para reputação`"
      class="flex items-center gap-2 bg-superficie rounded-full py-1 pl-1 pr-3 text-sm">
      <span class="w-7 h-7 rounded-full bg-acento text-white grid place-items-center text-xs">{{ a.papel[0] }}</span>
      {{ a.papel }} <small class="text-muted">{{ a.estado }}</small>
    </button>
    <span v-for="f in (mesa.ferramentas || []).filter(f => f.ligada)" :key="f.id"
      :title="`MCP ${f.nome} · crachá: ${f.cracha}${f.real ? ' · real' : ' · simulado'}`"
      class="flex items-center gap-1 bg-superficie rounded-full px-3 py-1 text-sm">🔌<small>{{ f.nome }}</small></span>
  </div>
</template>
