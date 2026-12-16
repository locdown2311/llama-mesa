<script setup>
defineProps({ marcos: Array });
defineEmits(["marco", "amanha"]);
</script>
<template>
  <div class="flex items-start mt-5 border-t-2 border-borda pt-2 overflow-x-auto"
       title="Timeline reversível: toque num marco para voltar">
    <button v-for="x in marcos" :key="x.id" @click="$emit('marco', x)"
      class="flex flex-col items-center min-w-24 text-xs text-muted text-center border-none bg-transparent">
      <i class="w-2.5 h-2.5 rounded-full bg-acento -mt-3.5 mb-1"></i>{{ x.label }}
    </button>
    <span v-if="!marcos.length" class="ficha">Timeline: suas ações viram marcos aqui.</span>
    <button @click="$emit('amanha')"
      class="flex flex-col items-center min-w-24 text-xs text-muted border-none bg-transparent">
      <i class="w-2.5 h-2.5 rounded-full border-2 border-acento bg-white -mt-3.5 mb-1"></i>amanhã 9h ›
    </button>
  </div>
</template>
