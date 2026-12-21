const URL_BASE = "https://vfuonimdujwlfavjtrsw.supabase.co";
const CHAVE = "sb_publishable_Ao5U9mhW9f9QOulWK7ovkQ_Sqd6yKkc"; // chave pública, feita para ficar no navegador
const $ = (id) => document.getElementById(id);
const dinheiro = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const h = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dataDe = (s) => new Date(s + "T12:00:00");

const ICONES = {
  calendar: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="3"/><path d="M16 2v4M8 2v4M3 10h18M8 15h3"/>',
  tesoura: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12"/>',
  relogio: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  ajustes: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  lixeira: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  esquerda: '<path d="m15 18-6-6 6-6"/>',
  direita: '<path d="m9 18 6-6-6-6"/>',
  link: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  externo: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
};
const svg = (nome) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;
const icone = (nome) => h("span", { className: "ico", innerHTML: svg(nome) });
document.querySelectorAll("[data-ico]").forEach((e) => (e.innerHTML = svg(e.dataset.ico)));

const TEMAS = [
  { id: "classico", nome: "Clássico", cores: ["#f1f3f0", "#c8372d", "#27508f"] },
  { id: "escuro-dourado", nome: "Escuro e dourado", cores: ["#14130f", "#d4a437", "#e9c46a"] },
  { id: "rosa-suave", nome: "Rosa suave", cores: ["#fbf1f0", "#c2456d", "#7a3358"] },
  { id: "verde-natural", nome: "Verde natural", cores: ["#eff4ee", "#2f7d4f", "#1f5c3a"] },
  { id: "neutro", nome: "Neutro", cores: ["#f3f4f6", "#374151", "#2563eb"] },
];

let sessao = JSON.parse(localStorage.getItem("sessao") || "null");
let negocio = null;
let servicos = [];
let temaEscolhido = "classico";
let intervalo = 30;
let base = new Date();
let diaSel = iso(new Date());
let editando = null;

/* ---------- avisos e confirmações ---------- */
let tempoToast;
function toast(texto, tipo = "") {
  const t = $("toast");
  t.textContent = texto;
  t.className = "visivel " + tipo;
  clearTimeout(tempoToast);
  tempoToast = setTimeout(() => (t.className = ""), 2800);
}

function confirmarAcao(texto, rotulo = "Confirmar") {
  return new Promise((resolve) => {
    const d = $("dlg-confirmar");
    $("conf-texto").textContent = texto;
    $("conf-sim").textContent = rotulo;
    d.oncancel = () => resolve(false);
    $("conf-sim").onclick = () => { d.close(); resolve(true); };
    $("conf-nao").onclick = () => { d.close(); resolve(false); };
    d.showModal();
  });
}

/* ---------- conexão ---------- */
async function auth(tipo, corpo) {
  const r = await fetch(`${URL_BASE}/auth/v1/token?grant_type=${tipo}`, {
    method: "POST", headers: { apikey: CHAVE, "Content-Type": "application/json" }, body: JSON.stringify(corpo),
  });
  const d = await r.json().catch(() => null);
  if (!r.ok) throw new Error("auth");
  sessao = { access_token: d.access_token, refresh_token: d.refresh_token };
  localStorage.setItem("sessao", JSON.stringify(sessao));
}

async function api(caminho, opcoes = {}, tentouRenovar = false) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    ...opcoes,
    headers: { apikey: CHAVE, Authorization: `Bearer ${sessao.access_token}`, "Content-Type": "application/json", Prefer: "return=representation", ...(opcoes.headers || {}) },
  });
  if (r.status === 401 && !tentouRenovar) {
    await auth("refresh_token", { refresh_token: sessao.refresh_token });
    return api(caminho, opcoes, true);
  }
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new Error((corpo && corpo.message) || "Erro de conexão");
  return corpo;
}

async function emailDaConta() {
  try {
    const r = await fetch(`${URL_BASE}/auth/v1/user`, { headers: { apikey: CHAVE, Authorization: `Bearer ${sessao.access_token}` } });
    const d = await r.json();
    return d.email || "";
  } catch (e) { return ""; }
}

/* ---------- entrar e sair ---------- */
async function entrar() {
  $("erro-login").textContent = "";
  try {
    await auth("password", { email: $("email").value.trim(), password: $("senha").value });
  } catch (e) {
    $("erro-login").textContent = "E-mail ou senha incorretos.";
    return;
  }
  $("senha").value = "";
  try {
    await abrirPainel();
  } catch (e) {
    console.error(e);
    $("erro-login").textContent = "Login ok, mas não foi possível abrir o painel: " + e.message;
  }
}

function sair() {
  localStorage.removeItem("sessao");
  sessao = null;
  delete document.documentElement.dataset.tema;
  delete document.documentElement.dataset.tipo;
  $("app").hidden = true;
  $("tela-login").hidden = false;
}

function aplicarTema(tema, tipo) {
  document.documentElement.dataset.tema = tema;
  document.documentElement.dataset.tipo = tipo;
}

async function abrirPainel() {
  const lista = await api("negocios?select=id,slug,nome,intervalo_min,abre,fecha,tipo,tema");
  if (!lista.length) { sair(); $("erro-login").textContent = "Este usuário não tem negócio vinculado."; return; }
  negocio = lista[0];
  temaEscolhido = negocio.tema;
  aplicarTema(negocio.tema, negocio.tipo);
  preencherNegocio();
  $("hoje-texto").textContent = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  base = new Date(); diaSel = iso(base);
  desenharSemana();
  $("tela-login").hidden = true;
  $("app").hidden = false;
  carregarAgenda();
  carregarServicos();
  emailDaConta().then((e) => ($("conta-email").textContent = e));
}

function preencherNegocio() {
  $("nome-negocio").textContent = negocio.nome;
  $("inicial").textContent = negocio.nome.trim().charAt(0).toUpperCase();
  $("cfg-nome").value = negocio.nome;
  $("tipo").value = negocio.tipo;
  $("abre").value = negocio.abre.slice(0, 5);
  $("fecha").value = negocio.fecha.slice(0, 5);
  definirIntervalo(negocio.intervalo_min);
  desenharTemas();
  const link = linkClientes();
  $("link-texto").textContent = link;
  $("abrir-link").href = link;
}

const linkClientes = () => new URL(`agenda.html?barbearia=${negocio.slug}`, location.href).href;

/* ---------- agenda ---------- */
function desenharSemana() {
  const caixa = $("dias");
  caixa.textContent = "";
  const hoje = iso(new Date());
  for (let i = 0; i < 7; i++) {
    const d = new Date(base); d.setDate(base.getDate() + i);
    const id = iso(d);
    const b = h("button", { className: "dia" + (id === hoje ? " hoje" : ""), type: "button" },
      h("span", { textContent: d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "") }),
      h("b", { textContent: String(d.getDate()) }));
    b.setAttribute("aria-pressed", String(id === diaSel));
    b.onclick = () => { diaSel = id; desenharSemana(); carregarAgenda(); };
    caixa.append(b);
  }
  $("mes").textContent = dataDe(diaSel).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
}

function moverSemana(dias) {
  base = new Date(base); base.setDate(base.getDate() + dias);
  diaSel = iso(base);
  desenharSemana();
  carregarAgenda();
}

async function carregarAgenda() {
  const dia = diaSel;
  const prox = dataDe(dia); prox.setDate(prox.getDate() + 1);
  const lista = $("lista-agenda");
  try {
    const itens = await api(`agendamentos?negocio_id=eq.${negocio.id}&inicio=gte.${dia}T00:00:00&inicio=lt.${iso(prox)}T00:00:00&order=inicio`);
    if (dia !== diaSel) return; // o usuário já trocou de dia
    $("stat-qtd").textContent = String(itens.length);
    $("stat-total").textContent = dinheiro(itens.reduce((t, a) => t + Number(a.total), 0));
    lista.textContent = "";
    if (!itens.length) {
      lista.append(h("div", { className: "vazio" }, icone("calendario"), h("p", { textContent: "Nenhum agendamento neste dia." })));
      return;
    }
    const agora = new Date();
    const agoraTxt = `${iso(agora)}T${String(agora.getHours()).padStart(2, "0")}:${String(agora.getMinutes()).padStart(2, "0")}:00`;
    const proximo = dia === iso(agora) ? itens.find((a) => a.fim > agoraTxt) : null;
    itens.forEach((a) => {
      const hora = (t) => t.slice(11, 16);
      const cancelar = h("button", { className: "icone perigo", type: "button", title: "Cancelar agendamento" }, icone("lixeira"));
      cancelar.setAttribute("aria-label", "Cancelar agendamento");
      cancelar.onclick = async () => {
        if (!(await confirmarAcao(`Cancelar o horário de ${a.nome_cliente}?`, "Cancelar horário"))) return;
        try { await api(`agendamentos?id=eq.${a.id}`, { method: "DELETE" }); toast("Agendamento cancelado."); carregarAgenda(); }
        catch (e) { toast("Não foi possível cancelar.", "erro"); }
      };
      const corpo = h("div", { className: "corpo" }, h("strong", { textContent: a.nome_cliente }));
      if (proximo && a.id === proximo.id) corpo.append(h("span", { className: "selo", textContent: "Próximo" }));
      const chips = h("div", {}); a.servicos.forEach((s) => chips.append(h("span", { className: "chip", textContent: s.nome })));
      corpo.append(chips);
      if (a.observacao) corpo.append(h("p", { className: "obs", textContent: a.observacao }));
      corpo.append(h("p", { className: "valor", textContent: dinheiro(a.total) }));
      lista.append(h("article", { className: "ag" + (proximo && a.id === proximo.id ? " prox" : "") },
        h("div", {}, h("div", { className: "hora", textContent: hora(a.inicio) }), h("div", { className: "ate", textContent: "até " + hora(a.fim) })),
        corpo, cancelar));
    });
  } catch (e) { toast("Não foi possível carregar a agenda.", "erro"); }
}

/* ---------- serviços ---------- */
async function carregarServicos() {
  try {
    servicos = await api(`servicos?negocio_id=eq.${negocio.id}&order=nome`);
    const lista = $("lista-servicos");
    lista.textContent = "";
    if (!servicos.length) {
      lista.append(h("div", { className: "vazio" }, icone("tesoura"), h("p", { textContent: "Nenhum serviço ainda. Toque no + para criar o primeiro." })));
      return;
    }
    servicos.forEach((s) => {
      const card = h("button", { className: "servico-card" + (s.ativo ? "" : " off"), type: "button" },
        h("div", {}, h("strong", { textContent: s.nome }), h("span", { textContent: `${s.duracao_min} min${s.ativo ? "" : " · oculto"}` })),
        h("span", { className: "preco", textContent: dinheiro(s.preco) }));
      card.onclick = () => abrirServico(s);
      lista.append(card);
    });
  } catch (e) { toast("Não foi possível carregar os serviços.", "erro"); }
}

function abrirServico(s) {
  editando = s;
  $("sv-titulo").textContent = s ? "Editar serviço" : "Novo serviço";
  $("sv-nome").value = s ? s.nome : "";
  $("sv-duracao").value = s ? s.duracao_min : "";
  $("sv-preco").value = s ? s.preco : "";
  $("sv-ativo").checked = s ? s.ativo : true;
  $("sv-excluir").hidden = !s;
  $("dlg-servico").showModal();
}

async function salvarServico() {
  const dados = { nome: $("sv-nome").value.trim(), duracao_min: Number($("sv-duracao").value), preco: Number($("sv-preco").value), ativo: $("sv-ativo").checked };
  if (dados.nome.length < 2 || !dados.duracao_min || $("sv-preco").value === "") return toast("Preencha nome, duração e preço.", "erro");
  try {
    if (editando) await api(`servicos?id=eq.${editando.id}`, { method: "PATCH", body: JSON.stringify(dados) });
    else await api("servicos", { method: "POST", body: JSON.stringify({ ...dados, negocio_id: negocio.id }) });
    $("dlg-servico").close();
    toast("Serviço salvo.");
    carregarServicos();
  } catch (e) { toast("Confira os dados do serviço.", "erro"); }
}

async function excluirServico() {
  $("dlg-servico").close();
  if (!(await confirmarAcao(`Excluir "${editando.nome}"? Agendamentos já feitos continuam na agenda.`, "Excluir"))) return;
  try { await api(`servicos?id=eq.${editando.id}`, { method: "DELETE" }); toast("Serviço excluído."); carregarServicos(); }
  catch (e) { toast("Não foi possível excluir.", "erro"); }
}

/* ---------- horários ---------- */
function definirIntervalo(min) {
  intervalo = min;
  $("int-30").setAttribute("aria-pressed", String(min === 30));
  $("int-60").setAttribute("aria-pressed", String(min === 60));
}

async function salvarHorarios() {
  if (!$("abre").value || !$("fecha").value || $("abre").value >= $("fecha").value) return toast("A hora de abrir precisa ser antes da de fechar.", "erro");
  try {
    const r = await api(`negocios?id=eq.${negocio.id}`, { method: "PATCH", body: JSON.stringify({ abre: $("abre").value, fecha: $("fecha").value, intervalo_min: intervalo }) });
    negocio = { ...negocio, ...r[0] };
    toast("Horários salvos.");
  } catch (e) { toast("Não foi possível salvar os horários.", "erro"); }
}

/* ---------- ajustes ---------- */
function desenharTemas() {
  const caixa = $("temas");
  caixa.textContent = "";
  TEMAS.forEach((t) => {
    const amostra = h("span", { className: "amostra" }, ...t.cores.map((c) => h("span", { style: `background:${c}` })));
    const b = h("button", { className: "tema", type: "button" }, amostra, t.nome);
    b.setAttribute("aria-pressed", String(t.id === temaEscolhido));
    b.onclick = () => { temaEscolhido = t.id; aplicarTema(t.id, $("tipo").value); desenharTemas(); };
    caixa.append(b);
  });
}

async function salvarAjustes() {
  const nome = $("cfg-nome").value.trim();
  if (nome.length < 2) return toast("Digite o nome do negócio.", "erro");
  try {
    const r = await api(`negocios?id=eq.${negocio.id}`, { method: "PATCH", body: JSON.stringify({ nome, tipo: $("tipo").value, tema: temaEscolhido }) });
    negocio = { ...negocio, ...r[0] };
    preencherNegocio();
    toast("Alterações salvas.");
  } catch (e) { toast("Não foi possível salvar.", "erro"); }
}

/* ---------- navegação ---------- */
function trocarAba(nome) {
  document.querySelectorAll(".aba").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.aba === nome)));
  ["agenda", "servicos", "horarios", "ajustes"].forEach((a) => ($("aba-" + a).hidden = a !== nome));
  if (nome !== "ajustes" && negocio) { // descarta prévia de tema não salva
    temaEscolhido = negocio.tema;
    aplicarTema(negocio.tema, negocio.tipo);
    $("cfg-nome").value = negocio.nome;
    $("tipo").value = negocio.tipo;
    desenharTemas();
  }
  window.scrollTo(0, 0);
}

document.querySelectorAll(".aba").forEach((b) => (b.onclick = () => trocarAba(b.dataset.aba)));
$("entrar").onclick = entrar;
$("senha").onkeydown = (e) => { if (e.key === "Enter") entrar(); };
$("sair").onclick = sair;
$("sem-ant").onclick = () => moverSemana(-7);
$("sem-prox").onclick = () => moverSemana(7);
$("ir-hoje").onclick = () => { base = new Date(); diaSel = iso(base); desenharSemana(); carregarAgenda(); };
$("novo-servico").onclick = () => abrirServico(null);
$("sv-salvar").onclick = salvarServico;
$("sv-cancelar").onclick = () => $("dlg-servico").close();
$("sv-excluir").onclick = excluirServico;
$("int-30").onclick = () => definirIntervalo(30);
$("int-60").onclick = () => definirIntervalo(60);
$("salvar-horarios").onclick = salvarHorarios;
$("salvar-ajustes").onclick = salvarAjustes;
$("tipo").onchange = () => aplicarTema(temaEscolhido, $("tipo").value);
$("copiar-link").onclick = async () => {
  try { await navigator.clipboard.writeText(linkClientes()); toast("Link copiado."); } catch (e) { toast("Copie o link mostrado na tela."); }
};
if (sessao) abrirPainel().catch(sair);