<script setup>
defineProps({ mesa: Object, silencio: Boolean });
defineEmits(["resolver", "abrir-pilha"]);
</script>
<template>
  <div v-if="silencio && mesa.aprovacao" class="border-[1.5px] border-ambar rounded-2xl p-3 bg-amber-50">
    <strong>🔕 Silêncio ligado</strong><br>
    <small>1 carta guardada na pilha. Resumo às 18h, ou toque para abrir.</small>
    <div class="acoes"><button @click="$emit('abrir-pilha')">Abrir pilha</button></div>
  </div>
  <div v-else-if="mesa.aprovacao" class="border-[1.5px] border-ambar rounded-2xl p-3 bg-amber-50">
    <strong>{{ mesa.aprovacao.pergunta }}</strong><br>
    <small>{{ mesa.aprovacao.detalhe }}</small>
    <div class="acoes">
      <button class="primario" @click="$emit('resolver', true)">Sim{{ mesa.aprovacao.doisSelos ? ", selar" : "" }}</button>
      <button @click="$emit('resolver', false)">Não</button>
    </div>
  </div>
  <span v-else class="ficha">Nada esperando você.</span>
  <p v-for="c in mesa.compromissos || []" :key="c.id || c" class="selo mt-2">🗓 {{ c.quando || "amanhã 9h" }}: {{ c.texto || c }}</p>
</template>
