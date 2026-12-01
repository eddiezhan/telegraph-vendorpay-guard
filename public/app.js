const form = document.querySelector('#evaluation-form');
const evaluateButton = document.querySelector('#evaluate-button');
const emptyState = document.querySelector('#empty-state');
const decisionResult = document.querySelector('#decision-result');
const verdict = document.querySelector('#verdict');
const riskValue = document.querySelector('#risk-value');
const verdictReason = document.querySelector('#verdict-reason');
const pipelineRequest = document.querySelector('#pipeline-request');
const pipelineMiner = document.querySelector('#pipeline-miner');
const pipelinePolicy = document.querySelector('#pipeline-policy');
const rawIntelligence = document.querySelector('#raw-intelligence');
const evidenceBody = document.querySelector('#evidence-body');
const networkPill = document.querySelector('#network-pill');
const guardCard = document.querySelector('.guard-card');

const shortHash = (value) => {
  if (!value) return '—';
  const text = String(value);
  return text.length > 24 ? `${text.slice(0, 13)}…${text.slice(-8)}` : text;
};

const formatMoney = (value) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

async function fetchJson(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(body.error ?? `Request failed with HTTP ${response.status}.`);
  }
  return body;
}

function renderStatus(status) {
  const isLive = status.mode === 'live';
  networkPill.classList.toggle('live', isLive);
  networkPill.classList.toggle('offline', !isLive);
  guardCard.classList.toggle('live', isLive);
  guardCard.classList.toggle('offline', !isLive);
  document.querySelector('#network-label').textContent = isLive
    ? status.paymentNetworkName
    : 'Payer required';
  document.querySelector('#guard-status').textContent = isLive
    ? 'Live payment rail'
    : 'Configuration required';
  document.querySelector('#guard-status-detail').textContent = isLive
    ? `Paid calls are capped at ${formatMoney(status.maxIntelligenceSpendUusdc / 1_000_000)} each.`
    : 'Set a funded testnet wallet to enable paid Telegraph evaluations.';
  document.querySelector('#spend-cap').textContent = formatMoney(
    status.maxIntelligenceSpendUusdc / 1_000_000,
  );
  document.querySelector('#inline-cap').textContent = formatMoney(
    status.maxIntelligenceSpendUusdc / 1_000_000,
  );
  document.querySelector('#payment-rail').textContent = isLive
    ? status.paymentScheme ?? 'escrow'
    : 'escrow';

  document.querySelector('#metric-total').textContent =
    status.totals.evaluations;
  document.querySelector('#metric-allowed').textContent = status.totals.allowed;
  document.querySelector('#metric-review').textContent = status.totals.review;
  document.querySelector('#metric-blocked').textContent = status.totals.blocked;
  document.querySelector('#metric-spend').textContent = formatMoney(
    status.totals.intelligenceSpendUsd,
  );
}

function renderResult(entry) {
  emptyState.classList.add('hidden');
  decisionResult.classList.remove('hidden');
  verdict.className = `verdict ${entry.decision}`;
  verdict.textContent = entry.decision;
  riskValue.textContent =
    entry.observedRisk.score === null
      ? `Level: ${entry.observedRisk.level ?? 'unknown'}`
      : `Risk ${entry.observedRisk.score.toFixed(1)} / 100`;
  verdictReason.textContent = entry.decisionReason;
  pipelineRequest.textContent =
    `${entry.vendorRequest.vendor} · ${formatMoney(entry.vendorRequest.amountUsd)} · ` +
    `${entry.vendorRequest.threshold} risk threshold`;
  pipelineMiner.textContent =
    `Miner ${entry.intelligence.minerId ?? 'unknown'} · ` +
    `${entry.intelligence.durationMs ?? 0} ms · ` +
    `${formatMoney(entry.intelligence.costUsd)}` +
    (entry.intelligence.receipt?.rail
      ? ` · ${entry.intelligence.receipt.rail}`
      : '');
  pipelinePolicy.textContent = `${
    entry.decision === 'allow'
      ? 'Vendor payment approved for the calling system.'
      : 'Vendor payment release remains blocked.'
  }`;
  document.querySelector('#signal-hash').textContent = shortHash(
    entry.intelligence.signalHash,
  );
  document.querySelector('#receipt-hash').textContent = shortHash(
    entry.intelligence.receipt?.receipt_hash,
  );
  document.querySelector('#payer-address').textContent = shortHash(
    entry.intelligence.payer,
  );
  document.querySelector('#intelligence-cost').textContent = formatMoney(
    entry.intelligence.costUsd,
  );
  rawIntelligence.textContent = JSON.stringify(
    entry.intelligence.answer,
    null,
    2,
  );
}

function renderEvidence(entries) {
  if (!entries.length) {
    evidenceBody.innerHTML =
      '<tr><td colspan="6" class="table-empty">Evaluations will appear here.</td></tr>';
    return;
  }
  evidenceBody.replaceChildren(
    ...entries.map((entry) => {
      const row = document.createElement('tr');
      const columns = [
        new Date(entry.createdAt).toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        entry.vendorRequest.vendor,
        formatMoney(entry.vendorRequest.amountUsd),
        entry.observedRisk.score === null
          ? entry.observedRisk.level ?? 'unknown'
          : `${entry.observedRisk.score.toFixed(1)} / 100`,
      ];
      for (const value of columns) {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.append(cell);
      }
      const decisionCell = document.createElement('td');
      const pill = document.createElement('span');
      pill.className = `decision-pill ${entry.decision}`;
      pill.textContent = entry.decision;
      decisionCell.append(pill);
      row.append(decisionCell);

      const signalCell = document.createElement('td');
      signalCell.textContent = shortHash(entry.intelligence.signalHash);
      row.append(signalCell);
      return row;
    }),
  );
}

async function refresh() {
  try {
    const [status, evidence] = await Promise.all([
      fetchJson('/api/status'),
      fetchJson('/api/evidence?limit=20'),
    ]);
    renderStatus(status);
    renderEvidence(evidence.entries);
    // Surface the newest persisted receipt immediately so reviewers and
    // returning operators can verify the paid result without resubmitting.
    if (evidence.entries.length > 0) {
      renderResult(evidence.entries[0]);
    }
  } catch (error) {
    networkPill.classList.add('offline');
    document.querySelector('#network-label').textContent = 'Service offline';
    document.querySelector('#guard-status').textContent = 'Service offline';
    document.querySelector('#guard-status-detail').textContent = error.message;
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  evaluateButton.disabled = true;
  evaluateButton.querySelector('span:first-child').textContent =
    'Buying intelligence…';
  try {
    const payload = Object.fromEntries(new FormData(form).entries());
    const entry = await fetchJson('/api/evaluate', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
    renderResult(entry);
    await refresh();
  } catch (error) {
    verdict.className = 'verdict review';
    verdict.textContent = 'error';
    riskValue.textContent = 'No charge confirmed';
    verdictReason.textContent = error.message;
    emptyState.classList.add('hidden');
    decisionResult.classList.remove('hidden');
  } finally {
    evaluateButton.disabled = false;
    evaluateButton.querySelector('span:first-child').textContent =
      'Buy intelligence and authorize';
  }
});

await refresh();
