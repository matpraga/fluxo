"use strict";

const TIPOS = {
  alagamento: { nome: "Alagamento", cor: "#2175D9", letra: "A" },
  acidente: { nome: "Acidente", cor: "#D64533", letra: "!" },
  buraco: { nome: "Rua esburacada", cor: "#B7740A", letra: "B" },
  terra: { nome: "Rua de terra", cor: "#8A5A3C", letra: "T" }
};

const CENTRO = [-1.4558, -48.4902];
const CHAVE = "fluxo-ocorrencias-v2";
const agora = () => Date.now();
const minutosAtras = (n) => agora() - n * 60000;
const comTempo = (o) => (o.exemplo ? { ...o, t: minutosAtras(o.min) } : o);

const BASE_EXEMPLOS = [
  { id: 1, tipo: "alagamento", local: "Exemplo perto do Ver-o-Peso", lat: -1.4527, lng: -48.5037, min: 8, conf: 12, exemplo: true },
  { id: 2, tipo: "buraco", local: "Exemplo perto da Basílica de Nazaré", lat: -1.4527, lng: -48.478, min: 21, conf: 8, exemplo: true },
  { id: 3, tipo: "acidente", local: "Exemplo perto do Mangal das Garças", lat: -1.4655, lng: -48.5047, min: 4, conf: 5, exemplo: true },
  { id: 4, tipo: "terra", local: "Exemplo na região do Marco", lat: -1.44, lng: -48.475, min: 60, conf: 3, exemplo: true },
  { id: 5, tipo: "alagamento", local: "Exemplo perto da Estação das Docas", lat: -1.4503, lng: -48.5027, min: 35, conf: 4, exemplo: true }
];
const exemplos = () => BASE_EXEMPLOS.map(comTempo);

let ocorrencias = carregar();
let filtro = "todos";
let busca = "";
let selecionado = null;
let abaAtual = "ocorrencias";
let pontoEscolhido = null;
let mapa = null;
let camada = null;
let marcadorTemp = null;
let marcadorUsuario = null;
let timerAviso = null;
const confirmadas = new Set();

const $ = (seletor) => document.querySelector(seletor);
const normalizar = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function el(tag, classe, texto) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

function carregar() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    if (Array.isArray(salvo) && salvo.length) return salvo.map(comTempo);
  } catch (erro) { }
  return exemplos();
}

function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(ocorrencias)); } catch (erro) { }
}

function avisar(texto) {
  const aviso = $("#aviso");
  aviso.textContent = texto;
  clearTimeout(timerAviso);
  timerAviso = setTimeout(() => { aviso.textContent = ""; }, 6000);
}

function tempo(t) {
  const m = Math.max(0, Math.round((agora() - t) / 60000));
  if (m < 1) return "agora";
  return m < 60 ? `há ${m} min` : `há ${Math.floor(m / 60)} h`;
}

function pontos(o) {
  const horas = (agora() - o.t) / 3600000;
  const peso = horas < 1 ? 1 : horas < 3 ? 0.5 : 0.2;
  return o.conf * peso;
}

function calcularRisco(lista) {
  const total = lista.filter((o) => o.tipo === "alagamento").reduce((soma, o) => soma + pontos(o), 0);
  if (total >= 15) return { nivel: "Alto", classe: "alto", orientacao: "Evite as áreas marcadas, não atravesse água parada e procure rotas alternativas." };
  if (total >= 6) return { nivel: "Médio", classe: "medio", orientacao: "Redobre a atenção nas áreas marcadas e cuidado com bueiros abertos." };
  return { nivel: "Baixo", classe: "baixo", orientacao: "Sem alertas fortes agora. Continue acompanhando o mapa." };
}

function visiveis() {
  const termo = normalizar(busca);
  return ocorrencias.filter((o) => {
    const tipoOk = filtro === "todos" || o.tipo === filtro;
    const buscaOk = !termo || normalizar(`${o.local} ${TIPOS[o.tipo].nome}`).includes(termo);
    return tipoOk && buscaOk;
  });
}

function iniciarMapa() {
  const div = $("#mapa");
  if (typeof L === "undefined") {
    div.classList.add("mapa-erro");
    div.textContent = "Não foi possível carregar o mapa. Verifique a conexão e recarregue a página.";
    return;
  }
  mapa = L.map(div).setView(CENTRO, 13);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(mapa);
  camada = L.layerGroup().addTo(mapa);
  mapa.on("click", (e) => {
    if (abaAtual === "relatar") marcarPonto(e.latlng.lat, e.latlng.lng);
  });
}

function render() {
  const lista = visiveis();
  desenharMapa(lista);
  desenharLista(lista);
  desenharResumo();
  desenharDetalhe();
  desenharAlertas();
}

function desenharMapa(lista) {
  if (!mapa) return;
  camada.clearLayers();
  lista.forEach((o) => {
    const tipo = TIPOS[o.tipo];
    const icone = L.divIcon({
      className: "pin-wrap",
      html: `<span class="pin${o.id === selecionado ? " ativo" : ""}" style="background:${tipo.cor}">${tipo.letra}</span>`,
      iconSize: [36, 36],
      iconAnchor: [18, 18]
    });
    const marcador = L.marker([o.lat, o.lng], { icon: icone, title: `${tipo.nome}: ${o.local}`, alt: tipo.nome });
    marcador.on("click", () => selecionar(o.id, false));
    marcador.addTo(camada);
  });
}

function itemOcorrencia(o, aoClicar) {
  const li = el("li");
  const botao = el("button");
  botao.type = "button";
  botao.style.borderLeftColor = TIPOS[o.tipo].cor;
  botao.append(
    el("strong", "", TIPOS[o.tipo].nome),
    el("span", "", o.local),
    el("small", "", `${tempo(o.t)} · ${o.conf} confirmações`)
  );
  botao.addEventListener("click", aoClicar);
  li.appendChild(botao);
  return li;
}

function desenharLista(lista) {
  const ul = $("#lista");
  ul.replaceChildren();
  if (!lista.length) {
    ul.appendChild(el("li", "nota", "Nenhuma ocorrência encontrada. Tente outro filtro ou relate uma nova."));
    return;
  }
  [...lista].sort((a, b) => b.t - a.t).forEach((o) => ul.appendChild(itemOcorrencia(o, () => selecionar(o.id, true))));
}

function desenharResumo() {
  const risco = calcularRisco(ocorrencias);
  const alagamentos = ocorrencias.filter((o) => o.tipo === "alagamento").length;
  $("#resumo").replaceChildren(
    el("span", "", `${ocorrencias.length} ocorrências, ${alagamentos} de alagamento.`),
    el("span", "risco " + risco.classe, `Risco: ${risco.nivel}`)
  );
}

function desenharDetalhe() {
  const caixa = $("#detalhe");
  const o = ocorrencias.find((x) => x.id === selecionado);
  caixa.replaceChildren();
  if (!o) return;
  caixa.style.borderLeftColor = TIPOS[o.tipo].cor;
  const confirmar = el("button", "", confirmadas.has(o.id) ? "Você já confirmou" : "Confirmar ocorrência");
  confirmar.type = "button";
  confirmar.disabled = confirmadas.has(o.id);
  confirmar.addEventListener("click", () => confirmarOcorrencia(o.id));
  caixa.append(
    el("p", "", `${TIPOS[o.tipo].nome}: ${o.local}`),
    el("p", "", `${tempo(o.t)} · ${o.conf} confirmações`),
    confirmar
  );
  if (o.meu) {
    const apagar = el("button", "apagar", "Apagar meu relato");
    apagar.type = "button";
    apagar.addEventListener("click", () => apagarOcorrencia(o.id));
    caixa.appendChild(apagar);
  }
}

function desenharAlertas() {
  const risco = calcularRisco(ocorrencias);
  $("#riscoGeral").replaceChildren(
    el("p", "risco " + risco.classe, `Risco geral de alagamento: ${risco.nivel}`),
    el("p", "", risco.orientacao)
  );
  const ul = $("#alertas");
  ul.replaceChildren();
  const ativos = ocorrencias.filter((o) => o.tipo === "alagamento" && pontos(o) >= 3).sort((a, b) => pontos(b) - pontos(a));
  if (!ativos.length) {
    ul.appendChild(el("li", "nota", "Nenhum alerta ativo no momento."));
    return;
  }
  ativos.forEach((o) => ul.appendChild(itemOcorrencia(o, () => selecionar(o.id, true))));
}

function mostrarAba(nome) {
  abaAtual = nome;
  document.querySelectorAll("[data-painel]").forEach((p) => { p.hidden = p.dataset.painel !== nome; });
  document.querySelectorAll("#abas button").forEach((b) => {
    if (b.dataset.aba === nome) b.setAttribute("aria-current", "true");
    else b.removeAttribute("aria-current");
  });
  $("#app").classList.toggle("sem-mapa", nome === "baixar");
  $("#mapa").classList.toggle("marcando", nome === "relatar");
  if (mapa && nome !== "baixar") setTimeout(() => mapa.invalidateSize(), 50);
}

function selecionar(id, mover) {
  const o = ocorrencias.find((x) => x.id === id);
  if (!o) return;
  selecionado = id;
  if (abaAtual !== "ocorrencias") mostrarAba("ocorrencias");
  render();
  if (mover && mapa) mapa.setView([o.lat, o.lng], Math.max(mapa.getZoom(), 15));
}

function confirmarOcorrencia(id) {
  const o = ocorrencias.find((x) => x.id === id);
  if (!o || confirmadas.has(id)) return;
  o.conf += 1;
  confirmadas.add(id);
  salvar();
  render();
}

function apagarOcorrencia(id) {
  ocorrencias = ocorrencias.filter((o) => o.id !== id);
  selecionado = null;
  salvar();
  render();
}

function obterLocalizacao(aoObter) {
  if (!navigator.geolocation) {
    avisar("Seu navegador não permite obter a localização.");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (p) => aoObter(p.coords.latitude, p.coords.longitude),
    () => avisar("Não foi possível obter sua localização. Permita o acesso no navegador ou marque o local no mapa."),
    { timeout: 10000 }
  );
}

function marcarPonto(lat, lng) {
  pontoEscolhido = { lat, lng };
  $("#pontoStatus").textContent = `Local marcado: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  if (!mapa) return;
  if (marcadorTemp) marcadorTemp.setLatLng([lat, lng]);
  else marcadorTemp = L.circleMarker([lat, lng], { radius: 10, color: "#07182B", fillColor: "#5FD0C8", fillOpacity: 1 }).addTo(mapa);
}

function limparPonto() {
  pontoEscolhido = null;
  if (marcadorTemp && mapa) mapa.removeLayer(marcadorTemp);
  marcadorTemp = null;
  $("#pontoStatus").textContent = "Clique no mapa para marcar o local ou use sua localização.";
}

$("#abas").addEventListener("click", (e) => {
  const botao = e.target.closest("button");
  if (botao) mostrarAba(botao.dataset.aba);
});

$("#filtros").addEventListener("click", (e) => {
  const botao = e.target.closest("button");
  if (!botao) return;
  filtro = botao.dataset.tipo;
  document.querySelectorAll("#filtros button").forEach((b) => b.setAttribute("aria-pressed", String(b === botao)));
  render();
});

$("#busca").addEventListener("input", (e) => {
  busca = e.target.value.trim();
  render();
});

$("#restaurar").addEventListener("click", () => {
  ocorrencias = exemplos().concat(ocorrencias.filter((o) => o.meu));
  confirmadas.clear();
  selecionado = null;
  salvar();
  render();
});

$("#btnLocal").addEventListener("click", () => {
  obterLocalizacao((lat, lng) => {
    if (!mapa) return;
    mapa.setView([lat, lng], 15);
    if (marcadorUsuario) marcadorUsuario.setLatLng([lat, lng]);
    else marcadorUsuario = L.circleMarker([lat, lng], { radius: 9, color: "#fff", weight: 3, fillColor: "#2175D9", fillOpacity: 1 }).addTo(mapa);
  });
});

$("#btnUsarLoc").addEventListener("click", () => {
  obterLocalizacao((lat, lng) => {
    marcarPonto(lat, lng);
    if (mapa) mapa.setView([lat, lng], 16);
  });
});

$("#formRelato").addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target;
  const msg = $("#msg");
  const tipo = f.elements.tipo.value;
  const detalhe = f.elements.detalhe.value.trim();
  const erros = [];
  if (!tipo) erros.push("Escolha o que aconteceu.");
  if (!pontoEscolhido) erros.push("Marque o local no mapa ou use sua localização.");
  if (detalhe.length > 0 && detalhe.length < 3) erros.push("O detalhe precisa ter pelo menos 3 caracteres.");
  if (!f.elements.seguro.checked) erros.push("Confirme que você está parado e em segurança.");
  if (erros.length) {
    msg.textContent = erros.join(" ");
    msg.className = "msg erro";
    return;
  }
  const nova = {
    id: agora(), tipo, local: detalhe || "Local marcado no mapa",
    lat: pontoEscolhido.lat, lng: pontoEscolhido.lng, t: agora(), conf: 1, meu: true
  };
  ocorrencias.push(nova);
  salvar();
  f.reset();
  limparPonto();
  filtro = "todos";
  busca = "";
  $("#busca").value = "";
  document.querySelectorAll("#filtros button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.tipo === "todos")));
  msg.textContent = "Alerta publicado! Ele já aparece no mapa.";
  msg.className = "msg ok";
  selecionar(nova.id, true);
});

iniciarMapa();
render();
