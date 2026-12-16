<script setup>
import Oficina from "./Oficina.vue";
import { brl } from "../store.js";
defineProps({ mesa: Object, blocoSel: String });
defineEmits(["bloco", "oficina"]);
</script>
<template>
  <article class="border border-borda rounded-2xl p-5 bg-white max-w-xl mx-auto w-full">
    <h2 @click="$emit('bloco', 'titulo')"
      :class="['text-2xl font-bold rounded-lg px-1 cursor-pointer hover:outline-2 hover:outline-acento', blocoSel === 'titulo' && 'outline-2 outline-acento']">
      {{ mesa.resultado.titulo }}</h2>
    <p @click="$emit('bloco', 'legenda')"
      :class="['rounded-lg px-1 cursor-pointer hover:outline-2 hover:outline-acento', blocoSel === 'legenda' && 'outline-2 outline-acento']">
      {{ mesa.resultado.legenda }}</p>
    <p v-if="mesa.resultado.preco !== null && mesa.resultado.preco !== undefined"
      @click="$emit('bloco', 'preco')"
      :class="['text-xl font-bold text-acento-ink rounded-lg px-1 cursor-pointer', blocoSel === 'preco' && 'outline-2 outline-acento']">
      {{ brl(mesa.resultado.preco) }}</p>
    <Oficina :mesa="mesa" @acao="$emit('oficina', $event)" />
    <p v-if="blocoSel" class="ficha">Bloco selecionado: fale com a mesa — “encurta”, “preço 16”, “publica”.</p>
  </article>
</template>
