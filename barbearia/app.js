const URL_BASE = "https://vfuonimdujwlfavjtrsw.supabase.co";
const CHAVE = "sb_publishable_Ao5U9mhW9f9QOulWK7ovkQ_Sqd6yKkc"; // chave pública, feita para ficar no navegador
const slug = new URLSearchParams(location.search).get("barbearia") || "joao";

const TEXTOS = {
  barbearia: { servicos: "O que vai fazer?", obs: "Detalhes do corte (opcional)", ph: "Ex.: degradê baixo, tesoura em cima" },
  salao: { servicos: "Quais serviços?", obs: "Detalhes (opcional)", ph: "Ex.: retoque na raiz, tom mais claro" },
  manicure: { servicos: "Quais serviços?", obs: "Detalhes (opcional)", ph: "Ex.: esmalte vermelho, unhas curtas" },
  outro: { servicos: "Qual serviço?", obs: "Observações (opcional)", ph: "" },
};

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...filhos) => { const e = Object.assign(document.createElement(tag), props); e.append(...filhos); return e; };
const dinheiro = (v) => Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

let servicos = [];
let escolhido = null; // horário escolhido (texto ISO)

async function api(caminho, opcoes = {}) {
  const r = await fetch(URL_BASE + "/rest/v1/" + caminho, {
    ...opcoes,
    headers: { apikey: CHAVE, "Content-Type": "application/json", ...(opcoes.headers || {}) },
  });
  const corpo = await r.json().catch(() => null);
  if (!r.ok) throw new Error((corpo && corpo.message) || "Erro de conexão");
  return corpo;
}

function aviso(texto, tipo = "") {
  const el = $("aviso");
  el.textContent = texto;
  el.className = tipo;
}

const idsMarcados = () => [...document.querySelectorAll("#servicos input:checked")].map((i) => i.value);

function atualizarResumo() {
  const marcados = servicos.filter((s) => idsMarcados().includes(s.id));
  const minutos = marcados.reduce((t, s) => t + s.duracao_min, 0);
  const total = marcados.reduce((t, s) => t + Number(s.preco), 0);
  $("resumo").textContent = marcados.length ? `Total: ${dinheiro(total)} · ${minutos} min` : "";
  $("passo-dia").hidden = !marcados.length;
  $("passo-hora").hidden = true;
  $("passo-dados").hidden = true;
  escolhido = null;
  if (marcados.length && $("dia").value) carregarHorarios();
}

async function carregarHorarios() {
  const dia = $("dia").value;
  if (!dia) return;
  escolhido = null;
  $("passo-dados").hidden = true;
  $("passo-hora").hidden = false;
  const caixa = $("horarios");
  caixa.textContent = "Carregando...";
  try {
    const livres = await api("rpc/horarios_livres", {
      method: "POST",
      body: JSON.stringify({ p_slug: slug, p_dia: dia, p_servicos: idsMarcados() }),
    });
    if (dia !== $("dia").value) return; // o cliente já trocou de dia
    caixa.textContent = "";
    if (!livres.length) {
      caixa.append(h("p", { className: "vazio", textContent: "Sem horários livres neste dia. Escolha outro dia." }));
      return;
    }
    livres.forEach((hr) => {
      const b = h("button", { type: "button", className: "hora", textContent: hr.slice(11, 16) });
      b.setAttribute("aria-pressed", "false");
      b.onclick = () => {
        document.querySelectorAll(".hora").forEach((x) => x.setAttribute("aria-pressed", "false"));
        b.setAttribute("aria-pressed", "true");
        escolhido = hr;
        $("passo-dados").hidden = false;
      };
      caixa.append(b);
    });
  } catch (e) {
    caixa.textContent = "";
    aviso("Não foi possível carregar os horários. Tente de novo.", "erro");
  }
}

function telaConfirmacao(nome, nomesServicos) {
  const dia = $("dia").value.split("-").reverse().join("/");
  const selo = h("div", { className: "selo", innerHTML: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>' });
  const main = document.querySelector("main");
  main.textContent = "";
  main.append(h("div", { className: "ok-tela" },
    selo,
    h("h1", { textContent: "Horário confirmado" }),
    h("p", { className: "destaque", textContent: `${dia} às ${escolhido.slice(11, 16)}` }),
    h("p", { textContent: `${nome}, te esperamos! Serviços: ${nomesServicos.join(", ")}.` }),
    h("button", { type: "button", textContent: "Fazer outro agendamento", onclick: () => location.reload() })));
}

async function confirmar() {
  const nome = $("nome").value.trim();
  if (nome.length < 2) return aviso("Digite seu nome.", "erro");
  if (!escolhido) return aviso("Escolha um horário.", "erro");
  const botao = $("confirmar");
  botao.disabled = true;
  aviso("");
  const nomesServicos = servicos.filter((s) => idsMarcados().includes(s.id)).map((s) => s.nome);
  try {
    await api("rpc/agendar", {
      method: "POST",
      body: JSON.stringify({
        p_slug: slug,
        p_nome: nome,
        p_inicio: escolhido,
        p_servicos: idsMarcados(),
        p_obs: $("obs").value.trim() || null,
      }),
    });
    telaConfirmacao(nome, nomesServicos);
  } catch (e) {
    if (e.message.includes("indisponível")) {
      aviso("Esse horário acabou de ser ocupado. Escolha outro.", "erro");
      carregarHorarios();
    } else {
      aviso("Não foi possível confirmar. Tente de novo.", "erro");
    }
    botao.disabled = false;
  }
}

async function iniciar() {
  try {
    const [negocio] = await api(`negocios?slug=eq.${encodeURIComponent(slug)}&select=id,nome,tipo,tema`);
    if (!negocio) return aviso("Negócio não encontrado. Confira o link.", "erro");
    document.documentElement.dataset.tema = negocio.tema;
    document.documentElement.dataset.tipo = negocio.tipo;
    const t = TEXTOS[negocio.tipo] || TEXTOS.outro;
    $("t-servicos").textContent = t.servicos;
    $("t-obs").textContent = t.obs;
    $("obs").placeholder = t.ph;
    $("titulo").textContent = negocio.nome;
    document.title = negocio.nome;
    servicos = await api(`servicos?negocio_id=eq.${negocio.id}&ativo=eq.true&select=id,nome,duracao_min,preco&order=nome`);
    servicos.forEach((s) => {
      const caixa = h("input", { type: "checkbox", value: s.id, onchange: atualizarResumo });
      $("servicos").append(h("label", { className: "servico" },
        caixa,
        h("span", { className: "nome", textContent: s.nome }),
        h("span", { className: "info", textContent: `${s.duracao_min} min · ${dinheiro(s.preco)}` })));
    });
  } catch (e) {
    aviso("Não foi possível abrir a agenda. Tente de novo em instantes.", "erro");
  }
}

const hoje = new Date();
$("dia").min = iso(hoje);
$("dia").max = iso(new Date(hoje.getTime() + 60 * 86400000));
$("dia").onchange = carregarHorarios;
$("confirmar").onclick = confirmar;
iniciar();