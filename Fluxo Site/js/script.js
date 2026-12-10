"use strict";

const TIPOS = {
  alagamento: { nome: "Alagamento", cor: "#2175D9", letra: "A" },
  acidente: { nome: "Acidente", cor: "#D64533", letra: "!" },
  buraco: { nome: "Rua esburacada", cor: "#B7740A", letra: "B" },
  terra: { nome: "Rua de terra", cor: "#8A5A3C", letra: "T" }
};

const BAIRROS = {
  "Marco": [24, 20], "São Brás": [58, 30], "Nazaré": [42, 48],
  "Umarizal": [74, 62], "Pedreira": [30, 76], "Batista Campos": [62, 84]
};

const CHAVE = "fluxo-ocorrencias-v1";
const agora = () => Date.now();
const minutosAtras = (n) => agora() - n * 60000;

const exemplos = () => [
  { id: 1, tipo: "alagamento", bairro: "Pedreira", local: "Av. Duque de Caxias", t: minutosAtras(8), conf: 12 },
  { id: 2, tipo: "buraco", bairro: "Marco", local: "Av. Almirante Barroso", t: minutosAtras(21), conf: 8 },
  { id: 3, tipo: "acidente", bairro: "Nazaré", local: "Av. Gov. José Malcher", t: minutosAtras(4), conf: 5 },
  { id: 4, tipo: "terra", bairro: "Pedreira", local: "Passagem São Pedro", t: minutosAtras(60), conf: 3 },
  { id: 5, tipo: "alagamento", bairro: "Umarizal", local: "Av. 14 de Março", t: minutosAtras(35), conf: 4 }
];

let ocorrencias = carregar();
let filtro = "todos";
let selecionado = null;
const confirmadas = new Set();

const $ = (seletor) => document.querySelector(seletor);

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(salvo) && salvo.length) return salvo;
  } catch (erro) { }
  return exemplos();
}

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(ocorrencias)); } catch (erro) { }
}

function tempo(t) {
  const m = Math.max(0, Math.round((agora() - t) / 60000));
  if (m < 1) return "agora";
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h`;
}

function posicao(o) {
  const [x, y] = BAIRROS[o.bairro] || [50, 50];
  return [x + ((o.id * 7) % 9) - 4, y + ((o.id * 5) % 9) - 4];
}

function calcularRisco(lista) {
  const pontos = lista.filter((o) => o.tipo === "alagamento").reduce((soma, o) => {
    const horas = (agora() - o.t) / 3600000;
    const peso = horas < 1 ? 1 : horas < 3 ? 0.5 : 0.2;
    return soma + o.conf * peso;
  }, 0);
  if (pontos >= 15) return { nivel: "Alto", classe: "alto" };
  if (pontos >= 6) return { nivel: "Médio", classe: "medio" };
  return { nivel: "Baixo", classe: "baixo" };
}

function render() {
  const visiveis = ocorrencias.filter((o) => filtro === "todos" || o.tipo === filtro);
  desenharMapa(visiveis);
  desenharLista(visiveis);
  desenharResumo();
  desenharDetalhe();
}

function desenharMapa(visiveis) {
  const mapa = $("#mapa");
  mapa.replaceChildren();
  Object.entries(BAIRROS).forEach(([nome, [x, y]]) => {
    const rotulo = el("span", "bairro", nome);
    rotulo.style.left = x + "%";
    rotulo.style.top = y + "%";
    rotulo.setAttribute("aria-hidden", "true");
    mapa.appendChild(rotulo);
  });
  visiveis.forEach((o) => {
    const [x, y] = posicao(o);
    const pin = el("button", "pin" + (o.id === selecionado ? " ativo" : ""), TIPOS[o.tipo].letra);
    pin.type = "button";
    pin.style.left = x + "%";
    pin.style.top = y + "%";
    pin.style.background = TIPOS[o.tipo].cor;
    pin.setAttribute("aria-label", `${TIPOS[o.tipo].nome}: ${o.local}`);
    pin.addEventListener("click", () => selecionar(o.id));
    mapa.appendChild(pin);
  });
}

function desenharLista(visiveis) {
  const lista = $("#lista");
  lista.replaceChildren();
  if (!visiveis.length) {
    lista.appendChild(el("li", "nota", "Nenhuma ocorrência deste tipo. Que tal relatar uma?"));
    return;
  }
  [...visiveis].sort((a, b) => b.t - a.t).forEach((o) => {
    const li = el("li");
    const botao = el("button");
    botao.type = "button";
    botao.style.borderLeftColor = TIPOS[o.tipo].cor;
    botao.append(
      el("strong", "", TIPOS[o.tipo].nome),
      el("span", "", `${o.local} · ${o.bairro}`),
      el("small", "", `${tempo(o.t)} · ${o.conf} confirmações`)
    );
    botao.addEventListener("click", () => selecionar(o.id));
    li.appendChild(botao);
    lista.appendChild(li);
  });
}

function desenharResumo() {
  const resumo = $("#resumo");
  const risco = calcularRisco(ocorrencias);
  const total = ocorrencias.filter((o) => o.tipo === "alagamento").length;
  resumo.replaceChildren(
    el("span", "", `${ocorrencias.length} ocorrências, ${total} de alagamento.`),
    el("span", "risco " + risco.classe, `Risco de alagamento: ${risco.nivel}`)
  );
}

function desenharDetalhe() {
  const caixa = $("#detalhe");
  const o = ocorrencias.find((x) => x.id === selecionado);
  caixa.replaceChildren();
  if (!o) {
    caixa.style.borderLeftColor = "";
    caixa.appendChild(el("p", "", "Toque em um ponto do mapa para ver os detalhes."));
    return;
  }
  caixa.style.borderLeftColor = TIPOS[o.tipo].cor;
  const botao = el("button", "", confirmadas.has(o.id) ? "Você já confirmou" : "Confirmar ocorrência");
  botao.type = "button";
  botao.disabled = confirmadas.has(o.id);
  botao.addEventListener("click", () => confirmar(o.id));
  caixa.append(
    el("p", "", `${TIPOS[o.tipo].nome} em ${o.local} (${o.bairro})`),
    el("p", "", `${tempo(o.t)} · ${o.conf} confirmações`),
    botao
  );
}

function selecionar(id) {
  selecionado = id;
  render();
}

function confirmar(id) {
  const o = ocorrencias.find((x) => x.id === id);
  if (!o || confirmadas.has(id)) return;
  o.conf += 1;
  confirmadas.add(id);
  salvar();
  render();
}

$("#filtros").addEventListener("click", (e) => {
  const botao = e.target.closest("button");
  if (!botao) return;
  filtro = botao.dataset.tipo;
  document.querySelectorAll("#filtros button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
  render();
});

$("#restaurar").addEventListener("click", () => {
  ocorrencias = exemplos();
  confirmadas.clear();
  selecionado = null;
  salvar();
  render();
});

$("#menuBtn").addEventListener("click", (e) => {
  const aberto = $("#menu").classList.toggle("aberto");
  e.currentTarget.setAttribute("aria-expanded", String(aberto));
});
$("#menu").addEventListener("click", (e) => {
  if (e.target.closest("a")) {
    $("#menu").classList.remove("aberto");
    $("#menuBtn").setAttribute("aria-expanded", "false");
  }
});

Object.keys(BAIRROS).forEach((nome) => {
  const opcao = el("option", "", nome);
  opcao.value = nome;
  $("#bairro").appendChild(opcao);
});

$("#formRelato").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = $("#msg");
  const tipo = f.elements.tipo.value;
  const bairro = f.elements.bairro.value;
  const local = f.elements.local.value.trim();
  const erros = [];
  if (!tipo) erros.push("Escolha o que aconteceu.");
  if (!bairro) erros.push("Selecione o bairro.");
  if (local.length < 5) erros.push("Descreva o local com pelo menos 5 caracteres.");
  if (!f.elements.seguro.checked) erros.push("Confirme que você está parado e em segurança.");
  if (erros.length) {
    msg.textContent = erros.join(" ");
    msg.className = "msg erro";
    return;
  }
  const nova = { id: agora(), tipo, bairro, local, t: agora(), conf: 1 };
  ocorrencias.push(nova);
  salvar();
  f.reset();
  filtro = "todos";
  document.querySelectorAll("#filtros button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tipo === "todos")));
  selecionado = nova.id;
  msg.textContent = "Alerta publicado! Veja o ponto no mapa, no topo da página.";
  msg.className = "msg ok";
  render();
});

render();
