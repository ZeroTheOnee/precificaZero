/* ============================================================
   ZeroPrecifica — script.js
   Módulos: Navegação | Ingredientes | Custos | Taxas |
            Produtos | Dashboard | Relatórios | Utils
   ============================================================ */

'use strict';

// ============================================================
// ESTADO GLOBAL
// ============================================================
const DB = {
  get ingredientes() { return JSON.parse(localStorage.getItem('zp_ing') || '[]'); },
  set ingredientes(v) { localStorage.setItem('zp_ing', JSON.stringify(v)); },

  get custos() { return JSON.parse(localStorage.getItem('zp_cf') || '{}'); },
  set custos(v) { localStorage.setItem('zp_cf', JSON.stringify(v)); },

  get taxas() { return JSON.parse(localStorage.getItem('zp_tx') || '{}'); },
  set taxas(v) { localStorage.setItem('zp_tx', JSON.stringify(v)); },

  get produtos() { return JSON.parse(localStorage.getItem('zp_prod') || '[]'); },
  set produtos(v) { localStorage.setItem('zp_prod', JSON.stringify(v)); },
};

// Produto sendo editado
let editingProdId = null;
// Callback de confirmação de modal
let modalCallback = null;
// Preço calculado atual do produto em edição
let prodPrecoAtual = 0;
let prodCustoAtual = 0;

// ============================================================
// UTILS
// ============================================================
const $ = (id) => document.getElementById(id);
const fmt = (n) => 'R$ ' + Number(n || 0).toFixed(2).replace('.', ',');
const pct = (n) => Number(n || 0).toFixed(1) + '%';
const uid = () => Math.random().toString(36).slice(2, 9);
const cleanNum = (s) => parseFloat(String(s).replace(',', '.')) || 0;

function toast(msg, type = 'success') {
  const div = document.createElement('div');
  div.className = `toast ${type}`;
  const icons = { success: '✅', error: '❌', info: 'ℹ️' };
  div.innerHTML = `<span>${icons[type] || ''}</span><span>${msg}</span>`;
  $('toastContainer').appendChild(div);
  setTimeout(() => div.remove(), 3100);
}

function confirmarModal(msg, cb) {
  modalCallback = cb;
  document.querySelector('.modal-body').textContent = msg;
  $('modalBackdrop').classList.add('active');
}

function statusBadge(margem) {
  if (margem >= 35) return '<span class="badge badge-green">Excelente</span>';
  if (margem >= 20) return '<span class="badge badge-yellow">Atenção</span>';
  return '<span class="badge badge-red">Risco</span>';
}

// Preço psicológico: 14.08 → 13.99 | 10.50 → 10.99 | 21.32 → 20.99
function precoPsico(preco) {
  if (preco <= 0) return preco;
  const floor = Math.floor(preco);
  // Se já termina em .99, mantém. Se decimal > 0, usa floor-.01 (ex: 14.08→13.99)
  // Mas se floor==preco (inteiro exato, ex: 15.00), usa 14.99
  const candidate = floor > 0 ? floor - 0.01 : 0.99;
  return candidate;
}

// ============================================================
// NAVEGAÇÃO
// ============================================================
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    // Ativa item
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    // Ativa página
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    $('page-' + page).classList.add('active');
    // Fecha sidebar mobile
    $('sidebar').classList.remove('open');
    $('overlay').classList.remove('active');
    // Atualiza views específicas
    if (page === 'dashboard') renderDashboard();
    if (page === 'relatorios') renderRelatorio('todos');
  });
});

// Mobile sidebar
$('burgerBtn').addEventListener('click', () => {
  $('sidebar').classList.toggle('open');
  $('overlay').classList.toggle('active');
});
$('overlay').addEventListener('click', () => {
  $('sidebar').classList.remove('open');
  $('overlay').classList.remove('active');
});

// Modal
$('modalCancelar').addEventListener('click', () => $('modalBackdrop').classList.remove('active'));
$('modalConfirmar').addEventListener('click', () => {
  if (modalCallback) modalCallback();
  $('modalBackdrop').classList.remove('active');
  modalCallback = null;
});

// ============================================================
// INGREDIENTES
// ============================================================

function calcCustoUnitario() {
  const qtd   = cleanNum($('ingQtd').value);
  const preco = cleanNum($('ingPreco').value);
  const un    = $('ingUnidade').value;
  if (!qtd || !preco) { $('ingCustoPreview').textContent = 'Custo unitário: —'; return; }
  const custo = preco / qtd;
  $('ingCustoPreview').textContent = `Custo unitário: ${fmt(custo)} por ${un}`;
}

['ingQtd', 'ingPreco', 'ingUnidade'].forEach(id => {
  $(id).addEventListener('input', calcCustoUnitario);
});

$('btnSalvarIng').addEventListener('click', () => {
  const nome  = $('ingNome').value.trim();
  const un    = $('ingUnidade').value;
  const qtd   = cleanNum($('ingQtd').value);
  const preco = cleanNum($('ingPreco').value);

  if (!nome || !qtd || !preco) { toast('Preencha todos os campos!', 'error'); return; }

  const custo_unit = preco / qtd;
  const list = DB.ingredientes;

  // Verifica se está editando
  const editIdx = $('btnSalvarIng').dataset.editIdx;
  if (editIdx !== undefined && editIdx !== '') {
    list[editIdx] = { id: list[editIdx].id, nome, un, qtd, preco, custo_unit };
    delete $('btnSalvarIng').dataset.editIdx;
    $('btnSalvarIng').textContent = 'Salvar Ingrediente';
  } else {
    list.push({ id: uid(), nome, un, qtd, preco, custo_unit });
  }

  DB.ingredientes = list;
  // Limpa
  ['ingNome','ingQtd','ingPreco'].forEach(id => $(id).value = '');
  $('ingUnidade').value = 'kg';
  calcCustoUnitario();
  renderIngredientes();
  toast('Ingrediente salvo!');
});

function renderIngredientes(filtro = '') {
  const list = DB.ingredientes.filter(i =>
    i.nome.toLowerCase().includes(filtro.toLowerCase())
  );
  const tbody = $('ingTableBody');

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">Nenhum ingrediente cadastrado.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map((ing) => `
    <tr>
      <td>${ing.nome}</td>
      <td>${ing.un}</td>
      <td>${ing.qtd}</td>
      <td>${fmt(ing.preco)}</td>
      <td>${fmt(ing.custo_unit)}/${ing.un}</td>
      <td>
        <button class="btn-icon" onclick="editarIng('${ing.id}')">✏️</button>
        <button class="btn-icon del" onclick="excluirIng('${ing.id}')">🗑️</button>
      </td>
    </tr>
  `).join('');
}

window.editarIng = function(id) {
  const all = DB.ingredientes;
  const idx = all.findIndex(i => i.id === id);
  if (idx === -1) return;
  const ing = all[idx];
  $('ingNome').value    = ing.nome;
  $('ingUnidade').value = ing.un;
  $('ingQtd').value     = ing.qtd;
  $('ingPreco').value   = ing.preco;
  $('btnSalvarIng').dataset.editIdx = idx;
  $('btnSalvarIng').textContent = 'Atualizar Ingrediente';
  calcCustoUnitario();
};

window.excluirIng = function(id) {
  confirmarModal('Excluir este ingrediente?', () => {
    DB.ingredientes = DB.ingredientes.filter(i => i.id !== id);
    renderIngredientes();
    toast('Ingrediente excluído.', 'info');
  });
};

$('ingBusca').addEventListener('input', (e) => renderIngredientes(e.target.value));

// ============================================================
// CUSTOS FIXOS
// ============================================================
const cfCampos = ['cfAluguel','cfEnergia','cfAgua','cfInternet','cfFuncionarios','cfGas','cfManutencao','cfOutros'];

function calcCFTotal() {
  const total = cfCampos.reduce((acc, id) => acc + cleanNum($(id).value), 0);
  $('cfTotal').textContent = `Total mensal: ${fmt(total)}`;
  const vendas = cleanNum($('cfVendas').value);
  $('cfPorProduto').textContent = vendas > 0
    ? `Custo fixo por produto: ${fmt(total / vendas)}`
    : 'Custo fixo por produto: —';
  return total;
}

cfCampos.forEach(id => $(id).addEventListener('input', calcCFTotal));
$('cfVendas').addEventListener('input', calcCFTotal);

$('btnSalvarCF').addEventListener('click', () => {
  const cf = {};
  cfCampos.forEach(id => cf[id] = cleanNum($(id).value));
  cf.vendas = cleanNum($('cfVendas').value);
  DB.custos = cf;
  toast('Custos fixos salvos!');
});

function carregarCF() {
  const cf = DB.custos;
  cfCampos.forEach(id => { if (cf[id] !== undefined) $(id).value = cf[id]; });
  if (cf.vendas) $('cfVendas').value = cf.vendas;
  calcCFTotal();
}

// ============================================================
// TAXAS
// ============================================================
$('btnSalvarTaxas').addEventListener('click', () => {
  const tx = {
    maquininha: cleanNum($('txMaquininha').value),
    delivery:   cleanNum($('txDelivery').value),
    ifood:      cleanNum($('txIfood').value),
    seguranca:  cleanNum($('txSeguranca').value),
    desperdicio:cleanNum($('txDesperdicio').value),
    margem:     cleanNum($('txMargem').value),
  };
  DB.taxas = tx;
  toast('Taxas salvas!');
});

function carregarTaxas() {
  const tx = DB.taxas;
  if (tx.maquininha !== undefined) $('txMaquininha').value = tx.maquininha;
  if (tx.delivery    !== undefined) $('txDelivery').value    = tx.delivery;
  if (tx.ifood       !== undefined) $('txIfood').value       = tx.ifood;
  if (tx.seguranca   !== undefined) $('txSeguranca').value   = tx.seguranca;
  if (tx.desperdicio !== undefined) $('txDesperdicio').value = tx.desperdicio;
  if (tx.margem      !== undefined) $('txMargem').value      = tx.margem;
}

// ============================================================
// PRODUTOS — ingredientes dinâmicos
// ============================================================
function getTaxas() {
  const tx = DB.taxas;
  return {
    maquininha: tx.maquininha || 0,
    delivery:   tx.delivery   || 0,
    ifood:      tx.ifood      || 0,
    seguranca:  tx.seguranca  || 0,
    desperdicio:tx.desperdicio|| 0,
    margem:     tx.margem     || 40,
  };
}

function getCustoFixoPorProduto() {
  const cf = DB.custos;
  const total = cfCampos.reduce((acc, id) => acc + (cf[id] || 0), 0);
  const vendas = cf.vendas || 1;
  return vendas > 0 ? total / vendas : 0;
}

$('btnAddIng').addEventListener('click', () => addIngRow());

function addIngRow(ingId = '', qtd = '') {
  const row = document.createElement('div');
  row.className = 'ing-row';

  const ings = DB.ingredientes;
  const opts = ings.map(i =>
    `<option value="${i.id}" ${i.id === ingId ? 'selected' : ''}>${i.nome} (${fmt(i.custo_unit)}/${i.un})</option>`
  ).join('');

  row.innerHTML = `
    <div class="form-group">
      <label>Ingrediente</label>
      <select class="ing-select">${opts.length ? opts : '<option value="">— nenhum cadastrado —</option>'}</select>
    </div>
    <div class="form-group">
      <label>Quantidade</label>
      <input type="number" class="ing-qtd" placeholder="Ex: 150" step="0.001" value="${qtd}" />
    </div>
    <div class="form-group">
      <label>Custo parcial</label>
      <div class="custo-preview ing-custo" style="margin-top:0">—</div>
    </div>
    <button class="ing-remove" title="Remover">✕</button>
  `;

  $('ingList').appendChild(row);

  const sel  = row.querySelector('.ing-select');
  const qtdI = row.querySelector('.ing-qtd');
  const custo= row.querySelector('.ing-custo');

  function updateCusto() {
    const ing = ings.find(i => i.id === sel.value);
    if (!ing) { custo.textContent = '—'; calcProduto(); return; }
    const q = cleanNum(qtdI.value);
    const c = ing.custo_unit * q;
    custo.textContent = fmt(c);
    calcProduto();
  }

  sel.addEventListener('change', updateCusto);
  qtdI.addEventListener('input',  updateCusto);
  row.querySelector('.ing-remove').addEventListener('click', () => {
    row.remove();
    calcProduto();
  });

  updateCusto();
}

function getIngRows() {
  const rows = [];
  document.querySelectorAll('#ingList .ing-row').forEach(row => {
    const id  = row.querySelector('.ing-select').value;
    const qtd = cleanNum(row.querySelector('.ing-qtd').value);
    if (id && qtd) rows.push({ id, qtd });
  });
  return rows;
}

function calcProduto() {
  const ings = DB.ingredientes;
  const tx   = getTaxas();
  const cfProd = getCustoFixoPorProduto();

  // Custo ingredientes
  const custoIng = getIngRows().reduce((acc, r) => {
    const ing = ings.find(i => i.id === r.id);
    return acc + (ing ? ing.custo_unit * r.qtd : 0);
  }, 0);

  const embalagem   = cleanNum($('prodEmbalagem').value);
  const desperdicio = custoIng * (tx.desperdicio / 100);
  const custoTotal  = custoIng + embalagem + cfProd + desperdicio;

  // Preenche resumo
  $('rIngredientes').textContent = fmt(custoIng);
  $('rEmbalagem').textContent    = fmt(embalagem);
  $('rOperacional').textContent  = fmt(cfProd);
  $('rDesperdicio').textContent  = fmt(desperdicio);
  $('rTotal').textContent        = fmt(custoTotal);

  // Margem
  const margem = cleanNum($('prodMargem').value) || tx.margem;
  if (margem <= 0 || margem >= 100 || custoTotal <= 0) {
    limpaPrecificacao();
    return;
  }

  const precoSugerido = custoTotal / (1 - margem / 100);
  const lucro         = precoSugerido - custoTotal;
  const markup        = (precoSugerido / custoTotal - 1) * 100;
  const psico         = precoPsico(precoSugerido);

  prodPrecoAtual = precoSugerido;
  prodCustoAtual = custoTotal;

  $('resPrecoPadrao').textContent = fmt(precoSugerido);
  $('resPrecoPsico').textContent  = fmt(psico);
  $('resLucro').textContent       = fmt(lucro);
  $('resMarkup').textContent      = pct(markup);

  // Slider
  const slider = $('sliderPreco');
  slider.min   = (custoTotal * 0.5).toFixed(1);
  slider.max   = (custoTotal * 3).toFixed(1);
  slider.value = precoSugerido.toFixed(1);
  updateSlider(precoSugerido, custoTotal);

  // Concorrência
  const conc = cleanNum($('prodConcorrencia').value);
  updateConcorrencia(precoSugerido, conc);
}

function limpaPrecificacao() {
  ['resPrecoPadrao','resPrecoPsico','resLucro','resMarkup'].forEach(id => $(id).textContent = '—');
  $('sliderResultado').innerHTML = '';
  $('concBadge').innerHTML = '';
}

// Slider
$('sliderPreco').addEventListener('input', (e) => {
  const val = cleanNum(e.target.value);
  updateSlider(val, prodCustoAtual);
  $('sliderPrecoVal').textContent = fmt(val);
});

function updateSlider(preco, custo) {
  if (!custo) return;
  const lucro  = preco - custo;
  const margem = (lucro / preco) * 100;
  let cor, status;
  if (margem >= 30) { cor = 'var(--green)'; status = '🟢 Excelente'; }
  else if (margem >= 15) { cor = 'var(--yellow)'; status = '🟡 Atenção'; }
  else { cor = 'var(--red)'; status = '🔴 Prejuízo'; }

  $('sliderResultado').innerHTML = `
    <span style="color:${cor}">${status}</span>
    <span>Lucro: <strong style="color:${cor}">${fmt(lucro)}</strong></span>
    <span>Margem: <strong style="color:${cor}">${pct(margem)}</strong></span>
  `;
  $('sliderPrecoVal').textContent = fmt(preco);
}

// Concorrência
$('prodConcorrencia').addEventListener('input', () => {
  calcProduto();
});

function updateConcorrencia(preco, conc) {
  const badge = $('concBadge');
  if (!conc) { badge.innerHTML = ''; return; }
  const diff = ((preco - conc) / conc) * 100;
  let cor, texto, rec;
  if (Math.abs(diff) <= 5) {
    cor = 'var(--blue)'; texto = '≈ Dentro da média';
    rec = 'Seu preço está competitivo. Bom posicionamento!';
  } else if (diff > 5) {
    cor = 'var(--red)'; texto = `▲ ${pct(diff)} acima da concorrência`;
    rec = 'Considere reduzir custos ou reposicionar o produto.';
  } else {
    cor = 'var(--green)'; texto = `▼ ${pct(Math.abs(diff))} abaixo da concorrência`;
    rec = 'Você tem margem para aumentar o preço sem perder clientes!';
  }
  badge.style.background = cor + '22';
  badge.style.border = `1px solid ${cor}`;
  badge.style.color = cor;
  badge.innerHTML = `<strong>${texto}</strong><br><small>${rec}</small>`;
}

// Promoção
document.querySelectorAll('.promo-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.promo-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const desc = cleanNum(btn.dataset.desc);
    simularPromocao(desc);
  });
});

function simularPromocao(desc) {
  if (!prodPrecoAtual) { $('promoResultado').textContent = 'Calcule o preço do produto primeiro.'; return; }
  const novoPreco = prodPrecoAtual * (1 - desc / 100);
  const lucro     = novoPreco - prodCustoAtual;
  const margem    = (lucro / novoPreco) * 100;
  const prej      = lucro < 0;

  $('promoResultado').innerHTML = `
    <span>Novo preço: <strong>${fmt(novoPreco)}</strong></span> &nbsp;
    <span style="color:${prej ? 'var(--red)' : 'var(--green)'}">Lucro: <strong>${fmt(lucro)}</strong></span> &nbsp;
    ${prej ? '<span style="color:var(--red)">⚠️ Esta promoção gera PREJUÍZO!</span>' : `<span>Margem restante: ${pct(margem)}</span>`}
  `;
}

// Recalc ao alterar campos
['prodEmbalagem', 'prodMargem'].forEach(id => $(id).addEventListener('input', calcProduto));

// ============================================================
// SALVAR PRODUTO
// ============================================================
$('btnSalvarProd').addEventListener('click', () => {
  const nome   = $('prodNome').value.trim();
  const cat    = $('prodCategoria').value;
  const ingRows= getIngRows();
  const emb    = cleanNum($('prodEmbalagem').value);
  const tempo  = cleanNum($('prodTempo').value);
  const margem = cleanNum($('prodMargem').value) || getTaxas().margem;
  const conc   = cleanNum($('prodConcorrencia').value);

  if (!nome) { toast('Informe o nome do produto!', 'error'); return; }
  if (margem <= 0 || margem >= 100) { toast('Margem deve ser entre 1% e 99%!', 'error'); return; }

  const tx = getTaxas();
  const ings = DB.ingredientes;
  const cfProd = getCustoFixoPorProduto();

  const custoIng = ingRows.reduce((acc, r) => {
    const ing = ings.find(i => i.id === r.id);
    return acc + (ing ? ing.custo_unit * r.qtd : 0);
  }, 0);
  const desperdicio = custoIng * (tx.desperdicio / 100);
  const custoTotal  = custoIng + emb + cfProd + desperdicio;
  const preco       = margem > 0 ? custoTotal / (1 - margem / 100) : custoTotal;
  const lucro       = preco - custoTotal;
  const markup      = custoTotal > 0 ? (preco / custoTotal - 1) * 100 : 0;

  const produto = {
    id: editingProdId || uid(),
    nome, cat, ingRows, embalagem: emb, tempo, margem, conc,
    custoIng, custoTotal, preco, lucro, markup,
    precoMargem: margem,
  };

  const list = DB.produtos;
  if (editingProdId) {
    const idx = list.findIndex(p => p.id === editingProdId);
    if (idx !== -1) list[idx] = produto;
    editingProdId = null;
    $('btnSalvarProd').textContent = 'Salvar Produto';
    $('btnCancelarProd').style.display = 'none';
  } else {
    list.push(produto);
  }

  DB.produtos = list;
  limparFormProduto();
  renderProdutos();
  toast('Produto salvo!');
});

$('btnCancelarProd').addEventListener('click', () => {
  editingProdId = null;
  $('btnSalvarProd').textContent = 'Salvar Produto';
  $('btnCancelarProd').style.display = 'none';
  limparFormProduto();
});

function limparFormProduto() {
  $('prodNome').value = '';
  $('prodCategoria').value = 'hamburguer';
  $('prodEmbalagem').value = '';
  $('prodTempo').value = '';
  $('prodMargem').value = '';
  $('prodConcorrencia').value = '';
  $('ingList').innerHTML = '';
  ['rIngredientes','rEmbalagem','rOperacional','rDesperdicio','rTotal'].forEach(id => $(id).textContent = 'R$ 0,00');
  limpaPrecificacao();
  prodPrecoAtual = 0; prodCustoAtual = 0;
  $('promoResultado').innerHTML = '';
  document.querySelectorAll('.promo-btn').forEach(b => b.classList.remove('active'));
}

function renderProdutos() {
  const list = DB.produtos;
  const tbody = $('prodTableBody');

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Nenhum produto cadastrado.</td></tr>';
    return;
  }

  const catLabels = {
    hamburguer:'🍔 Hambúrguer', pizza:'🍕 Pizza', doce:'🍰 Doce',
    bebida:'🥤 Bebida', lanche:'🥙 Lanche', prato:'🍽️ Prato', outro:'📦 Outro'
  };

  tbody.innerHTML = list.map(p => {
    const m = (p.lucro / p.preco) * 100;
    return `
      <tr>
        <td><strong>${p.nome}</strong></td>
        <td>${catLabels[p.cat] || p.cat}</td>
        <td>${fmt(p.custoTotal)}</td>
        <td>${fmt(p.preco)}</td>
        <td>${fmt(p.lucro)}</td>
        <td>${pct(m)}</td>
        <td>
          <button class="btn-icon" onclick="editarProd('${p.id}')">✏️</button>
          <button class="btn-icon del" onclick="excluirProd('${p.id}')">🗑️</button>
        </td>
      </tr>
    `;
  }).join('');
}

window.editarProd = function(id) {
  const prod = DB.produtos.find(p => p.id === id);
  if (!prod) return;

  editingProdId = id;
  $('prodNome').value        = prod.nome;
  $('prodCategoria').value   = prod.cat;
  $('prodEmbalagem').value   = prod.embalagem;
  $('prodTempo').value       = prod.tempo;
  $('prodMargem').value      = prod.margem;
  $('prodConcorrencia').value= prod.conc || '';

  // Recarrega ingredientes
  $('ingList').innerHTML = '';
  prod.ingRows.forEach(r => addIngRow(r.id, r.qtd));

  $('btnSalvarProd').textContent = 'Atualizar Produto';
  $('btnCancelarProd').style.display = 'inline-flex';

  // Vai para aba produtos
  document.querySelector('[data-page="produtos"]').click();
  window.scrollTo(0, 0);
  calcProduto();
};

window.excluirProd = function(id) {
  confirmarModal('Excluir este produto?', () => {
    DB.produtos = DB.produtos.filter(p => p.id !== id);
    renderProdutos();
    toast('Produto excluído.', 'info');
  });
};

// ============================================================
// DASHBOARD
// ============================================================
function renderDashboard() {
  const list = DB.produtos;
  $('kpiTotal').textContent = list.length;

  if (!list.length) {
    $('kpiBest').textContent  = '—';
    $('kpiWorst').textContent = '—';
    $('kpiAvg').textContent   = 'R$ 0,00';
    $('alertsContainer').innerHTML  = '<div class="empty-state-small">Nenhum alerta.</div>';
    $('insightsContainer').innerHTML = '<div class="empty-state-small">Cadastre produtos para receber insights.</div>';
    $('dashTableBody').innerHTML = '<tr><td colspan="6" class="empty-cell">Nenhum produto cadastrado.</td></tr>';
    return;
  }

  const sorted = [...list].sort((a, b) => b.lucro - a.lucro);
  const worst  = [...list].sort((a, b) => {
    const ma = (a.lucro / a.preco) * 100;
    const mb = (b.lucro / b.preco) * 100;
    return ma - mb;
  });

  $('kpiBest').textContent  = sorted[0].nome;
  $('kpiWorst').textContent = worst[0].nome;

  const avgLucro = list.reduce((a, p) => a + p.lucro, 0) / list.length;
  $('kpiAvg').textContent = fmt(avgLucro);

  // Alertas
  const alertas = [];
  list.forEach(p => {
    const m = (p.lucro / p.preco) * 100;
    if (p.lucro < 0)  alertas.push({ type: 'error', msg: `⛔ "${p.nome}" está sendo vendido abaixo do custo!` });
    else if (m < 15)  alertas.push({ type: 'warn',  msg: `⚠️ "${p.nome}" tem margem muito baixa (${pct(m)}).` });
    if (p.conc && p.preco > p.conc * 1.1)
      alertas.push({ type: 'warn', msg: `📊 "${p.nome}" está 10%+ acima da concorrência.` });
  });

  $('alertsContainer').innerHTML = alertas.length
    ? alertas.map(a => `<div class="alert-item ${a.type === 'warn' ? 'warn' : ''}">${a.msg}</div>`).join('')
    : '<div class="empty-state-small">Nenhum alerta — seus produtos estão saudáveis 🎉</div>';

  // Insights
  const insights = [];
  const ings = DB.ingredientes;

  list.forEach(p => {
    // Insight: pode aumentar preço em relação à concorrência
    if (p.conc && p.preco < p.conc * 0.95) {
      const delta = p.conc * 0.95 - p.preco;
      insights.push(`💰 "${p.nome}" pode ter o preço aumentado em até ${fmt(delta)} sem ultrapassar a concorrência.`);
    }

    // Insight: ingrediente com maior custo
    if (p.ingRows && p.ingRows.length) {
      let maiorCusto = 0, maiorNome = '';
      p.ingRows.forEach(r => {
        const ing = ings.find(i => i.id === r.id);
        if (!ing) return;
        const c = ing.custo_unit * r.qtd;
        if (c > maiorCusto) { maiorCusto = c; maiorNome = ing.nome; }
      });
      if (maiorNome && p.custoIng > 0) {
        const pct_ing = (maiorCusto / p.custoIng) * 100;
        if (pct_ing > 30) {
          insights.push(`🧂 Em "${p.nome}", ${maiorNome} representa ${pct_ing.toFixed(0)}% do custo de ingredientes. Considere alternativas.`);
        }
      }
    }
  });

  // Insight geral
  if (list.length > 1) {
    insights.push(`📈 Você tem ${list.length} produtos. O mais lucrativo é "${sorted[0].nome}" com ${fmt(sorted[0].lucro)} de lucro por unidade.`);
  }

  $('insightsContainer').innerHTML = insights.length
    ? insights.slice(0, 4).map(i => `<div class="insight-item">${i}</div>`).join('')
    : '<div class="empty-state-small">Sem insights no momento.</div>';

  // Tabela dash
  const catLabels = {
    hamburguer:'🍔', pizza:'🍕', doce:'🍰', bebida:'🥤', lanche:'🥙', prato:'🍽️', outro:'📦'
  };

  $('dashTableBody').innerHTML = sorted.map(p => {
    const m = (p.lucro / p.preco) * 100;
    return `
      <tr>
        <td>${catLabels[p.cat] || ''} ${p.nome}</td>
        <td>${fmt(p.custoTotal)}</td>
        <td>${fmt(p.preco)}</td>
        <td>${fmt(p.lucro)}</td>
        <td>${pct(m)}</td>
        <td>${statusBadge(m)}</td>
      </tr>
    `;
  }).join('');
}

// ============================================================
// RELATÓRIOS
// ============================================================
function renderRelatorio(filtro = 'todos') {
  let list = [...DB.produtos];

  if (filtro === 'lucrativos') list.sort((a, b) => b.lucro - a.lucro);
  else if (filtro === 'baixos') list.sort((a, b) => {
    const ma = (a.lucro / a.preco) * 100;
    const mb = (b.lucro / b.preco) * 100;
    return ma - mb;
  });
  else if (filtro === 'risco') list = list.filter(p => {
    const m = (p.lucro / p.preco) * 100;
    return m < 20;
  });

  const catLabels = {
    hamburguer:'🍔 Hambúrguer', pizza:'🍕 Pizza', doce:'🍰 Doce',
    bebida:'🥤 Bebida', lanche:'🥙 Lanche', prato:'🍽️ Prato', outro:'📦 Outro'
  };

  const tbody = $('relTableBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">Nenhum produto encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(p => {
    const m = (p.lucro / p.preco) * 100;
    return `
      <tr>
        <td><strong>${p.nome}</strong></td>
        <td>${catLabels[p.cat] || p.cat}</td>
        <td>${fmt(p.custoTotal)}</td>
        <td>${fmt(p.preco)}</td>
        <td>${fmt(p.lucro)}</td>
        <td>${pct(m)}</td>
        <td>${statusBadge(m)}</td>
      </tr>
    `;
  }).join('');
}

document.querySelectorAll('.filter-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    renderRelatorio(btn.dataset.filter);
  });
});

// ============================================================
// EXPORTAÇÃO / IMPRESSÃO
// ============================================================
$('btnImprimir').addEventListener('click', () => window.print());

$('btnExportPDF').addEventListener('click', () => {
  toast('Abrindo janela de impressão para PDF...', 'info');
  setTimeout(() => window.print(), 400);
});

// ============================================================
// INIT — carrega tudo ao abrir
// ============================================================
function init() {
  carregarCF();
  carregarTaxas();
  renderIngredientes();
  renderProdutos();
  renderDashboard();
}

document.addEventListener('DOMContentLoaded', init);
