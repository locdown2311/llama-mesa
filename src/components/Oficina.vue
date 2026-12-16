<script setup>
defineProps({ mesa: Object });
defineEmits(["acao"]);
</script>
<template>
  <div v-if="mesa.oficina" class="mt-3 text-left">
    <p class="ficha">Oficina (simulado){{ mesa.oficina.pausada ? " · ⏸ pausada pelo Vigia" : "" }}</p>
    <div v-for="p in mesa.oficina.fila" :key="p.id" class="my-1">
      <span>{{ p.nome }} <small class="text-muted">{{ p.estado }}<template v-if="p.estado === 'imprimindo'"> · {{ p.progresso }}% · {{ p.minutosRestantes }} min</template></small></span>
      <span class="block h-1.5 bg-campo rounded-full overflow-hidden"><i class="block h-full bg-acento" :style="{ width: p.progresso + '%' }"></i></span>
    </div>
    <p class="ficha">{{ mesa.oficina.filamento.map(f => `${f.material}: ${f.gramas}g`).join(" · ") }}</p>
    <div class="acoes">
      <button @click="$emit('acao', 'avancar')">Avançar 10 min</button>
      <button @click="$emit('acao', 'vigia')">Vigia: espaguete!</button>
      <button @click="$emit('acao', 'pedido')">Pedido da loja → fila</button>
      <button v-if="mesa.oficina.pausada" @click="$emit('acao', 'retomar')">Retomar</button>
    </div>
  </div>
</template>
