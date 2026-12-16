<script setup>
defineProps({ aberta: Boolean, titulo: String });
defineEmits(["fechar"]);
</script>
<template>
  <div v-if="aberta" class="fixed inset-0 bg-black/40 grid place-items-center z-10" @click.self="$emit('fechar')">
    <div class="bg-white rounded-2xl p-5 max-w-md w-[calc(100%-2rem)] max-h-[86vh] overflow-auto">
      <h3 v-if="titulo" class="font-bold mb-2">{{ titulo }}</h3>
      <slot />
    </div>
  </div>
</template>
