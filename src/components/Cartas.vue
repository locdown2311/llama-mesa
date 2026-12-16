<script setup>
defineProps({ mesa: Object });
defineEmits(["carta"]);
const icone = (t) => ({ link: "🔗", pasta: "📁", skill: "📖", editor: "✏️", terminal: "⌨️" }[t] || "📄");
</script>
<template>
  <div class="grid gap-2 content-start">
    <button v-for="c in mesa.cartas" :key="c.id" @click="$emit('carta', c)"
      :title="`${c.tipo} · ${c.zona} — toque: zoom/abrir`"
      class="border border-borda rounded-xl px-3 py-2 bg-white text-sm text-left w-full">
      {{ icone(c.tipo) }} {{ c.nome }}<small class="block text-muted">{{ c.detalhe }}</small>
    </button>
    <span v-if="!mesa.cartas.length" class="ficha">Solte uma pasta ou link aqui</span>
  </div>
</template>
