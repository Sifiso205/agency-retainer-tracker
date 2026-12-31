const STORAGE_KEY = 'retainerpulse_tasks_v1';
const CONFIG_KEY = 'retainerpulse_config_v1';

let tasks = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let config = JSON.parse(localStorage.getItem(CONFIG_KEY)) || {
  client: 'Cape Logistics Portal',
  fee: 45000,
  hours: 50
};

// DOM Elements
const clientNameInput = document.getElementById('clientName');
const retainerFeeInput = document.getElementById('retainerFee');
const contractHoursInput = document.getElementById('contractHours');

const taskForm = document.getElementById('taskForm');
const taskTitleInput = document.getElementById('taskTitle');
const taskHoursInput = document.getElementById('taskHours');
const taskOwnerInput = document.getElementById('taskOwner');
const scopeTypeInput = document.getElementById('scopeType');

const taskBody = document.getElementById('taskBody');
const emptyState = document.getElementById('emptyState');
const filterScopeSelect = document.getElementById('filterScope');

const loadDemoBtn = document.getElementById('loadDemoBtn');
const copyNoticeBtn = document.getElementById('copyNoticeBtn');
const clearAllBtn = document.getElementById('clearAllBtn');

// Populate saved contract inputs
clientNameInput.value = config.client;
retainerFeeInput.value = config.fee;
contractHoursInput.value = config.hours;

function saveAll() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

function formatZAR(amount) {
  return 'R ' + amount.toLocaleString('en-ZA', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function renderDashboard() {
  const filterVal = filterScopeSelect.value;
  const visibleTasks = tasks.filter(t => filterVal === 'all' || t.scope === filterVal);

  let totalLogged = 0;
  let creepHours = 0;

  tasks.forEach(t => {
    totalLogged += t.hours;
    if (t.scope === 'scope_creep') {
      creepHours += t.hours;
    }
  });

  const contractedRate = config.hours > 0 ? config.fee / config.hours : 0;
  const effectiveDenominator = Math.max(config.hours, totalLogged);
  const effectiveRate = effectiveDenominator > 0 ? config.fee / effectiveDenominator : 0;
  const overrunHours = Math.max(0, totalLogged - config.hours);
  const remainingHours = Math.max(0, config.hours - totalLogged);
  const burnPct = config.hours > 0 ? (totalLogged / config.hours) * 100 : 0;
  const creepPct = totalLogged > 0 ? (creepHours / totalLogged) * 100 : 0;

  // Update Progress Bar
  document.getElementById('burnPctLabel').textContent = `${burnPct.toFixed(1)}% Retainer Used`;
  document.getElementById('hoursRemainingLabel').textContent = overrunHours > 0
    ? `${overrunHours.toFixed(1)} hrs OVER cap`
    : `${remainingHours.toFixed(1)} hrs remaining`;

  const bar = document.getElementById('burnProgressBar');
  bar.style.width = `${Math.min(burnPct, 100)}%`;
  bar.style.backgroundColor = burnPct > 100 ? '#dc2626' : (burnPct >= 80 ? '#d97706' : '#4f46e5');

  // Update KPI Cards
  document.getElementById('kpiHoursLogged').textContent = `${totalLogged.toFixed(1)} / ${config.hours} hrs`;
  document.getElementById('kpiOverrunSub').textContent = `${overrunHours.toFixed(1)} hrs unbilled overrun`;

  document.getElementById('kpiEffectiveRate').textContent = `${formatZAR(effectiveRate)} / hr`;
  document.getElementById('kpiContractRateSub').textContent = `Contracted: ${formatZAR(contractedRate)} / hr`;

  document.getElementById('kpiCreepPct').textContent = `${creepPct.toFixed(1)}%`;
  document.getElementById('kpiCreepHoursSub').textContent = `${creepHours.toFixed(1)} hrs out-of-scope work`;

  const healthEl = document.getElementById('kpiHealthStatus');
  const healthSub = document.getElementById('kpiHealthSub');
  if (burnPct > 100) {
    healthEl.textContent = 'Margin Erosion';
    healthEl.style.color = '#dc2626';
    healthSub.textContent = 'Retainer exceeded — raise change order';
  } else if (burnPct >= 80 || creepPct >= 25) {
    healthEl.textContent = 'At Risk';
    healthEl.style.color = '#d97706';
    healthSub.textContent = 'Approaching monthly hour ceiling';
  } else {
    healthEl.textContent = 'Healthy';
    healthEl.style.color = '#0f766e';
    healthSub.textContent = 'Within contracted SLA';
  }

  // Render Table
  taskBody.innerHTML = '';
  emptyState.style.display = visibleTasks.length === 0 ? 'block' : 'none';

  visibleTasks.forEach(task => {
    const impliedVal = task.hours * contractedRate;
    const isCreep = task.scope === 'scope_creep';
    const badgeHtml = isCreep
      ? '<span class="pill pill-danger">Scope Creep</span>'
      : '<span class="pill pill-ok">In-Scope</span>';

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>
        <span class="emp-name">${escapeHtml(task.title)}</span>
        <span class="meta-sub">By ${escapeHtml(task.owner)}</span>
      </td>
      <td>${badgeHtml}</td>
      <td><strong>${task.hours.toFixed(2)}h</strong></td>
      <td>${formatZAR(impliedVal)}</td>
      <td>
        <button class="delete-btn" data-id="${task.id}" title="Remove entry" aria-label="Remove entry">✕</button>
      </td>
    `;
    taskBody.appendChild(tr);
  });
}

// Contract Config Listeners
[clientNameInput, retainerFeeInput, contractHoursInput].forEach(el => {
  el.addEventListener('input', () => {
    config.client = clientNameInput.value.trim() || 'Client Account';
    config.fee = Math.max(0, parseFloat(retainerFeeInput.value) || 0);
    config.hours = Math.max(1, parseFloat(contractHoursInput.value) || 1);
    saveAll();
    renderDashboard();
  });
});

// Add Task
taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const entry = {
    id: Date.now().toString(),
    title: taskTitleInput.value.trim(),
    hours: parseFloat(taskHoursInput.value),
    owner: taskOwnerInput.value.trim(),
    scope: scopeTypeInput.value
  };
  tasks.unshift(entry);
  saveAll();
  renderDashboard();

  taskTitleInput.value = '';
  taskHoursInput.value = '';
});

// Delete Task
taskBody.addEventListener('click', (e) => {
  const btn = e.target.closest('.delete-btn');
  if (!btn) return;
  const id = btn.getAttribute('data-id');
  tasks = tasks.filter(t => t.id !== id);
  saveAll();
  renderDashboard();
});

filterScopeSelect.addEventListener('change', renderDashboard);

clearAllBtn.addEventListener('click', () => {
  if (tasks.length === 0) return;
  tasks = [];
  saveAll();
  renderDashboard();
});

loadDemoBtn.addEventListener('click', () => {
  tasks = [
    { id: '301', title: 'Monthly security patches & dependency audit', hours: 14, owner: 'Sipho (Frontend)', scope: 'in_scope' },
    { id: '302', title: 'Shipment tracking API integration', hours: 18, owner: 'Amina (Full Stack)', scope: 'in_scope' },
    { id: '303', title: 'Unplanned CEO custom PDF export redesign', hours: 11.5, owner: 'Sipho (Frontend)', scope: 'scope_creep' },
    { id: '304', title: 'Ad-hoc weekend CSV import hotfix', hours: 9, owner: 'Amina (Full Stack)', scope: 'scope_creep' }
  ];
  saveAll();
  renderDashboard();
});

copyNoticeBtn.addEventListener('click', () => {
  const totalLogged = tasks.reduce((sum, t) => sum + t.hours, 0);
  const creepHours = tasks.filter(t => t.scope === 'scope_creep').reduce((sum, t) => sum + t.hours, 0);
  const contractedRate = config.hours > 0 ? config.fee / config.hours : 0;

  const nl = String.fromCharCode(10);
  const summary = [
    `Hi ${config.client} Team,`,
    ``,
    `Quick retainer utilization update for this cycle:`,
    `• Contracted Hours: ${config.hours} hrs (${formatZAR(config.fee)})`,
    `• Hours Logged to Date: ${totalLogged.toFixed(1)} hrs`,
    `• Out-of-Scope Requests Logged: ${creepHours.toFixed(1)} hrs`,
    ``,
    `To keep upcoming deliverables on schedule without impacting sprint velocity, please confirm if you would like us to issue a change-request add-on at ${formatZAR(contractedRate)}/hr for additional out-of-scope items.`,
    ``,
    `Kind regards,`,
    `Account Delivery Team`
  ].join(nl);

  navigator.clipboard.writeText(summary).then(() => {
    const orig = copyNoticeBtn.textContent;
    copyNoticeBtn.textContent = 'Copied to Clipboard!';
    setTimeout(() => { copyNoticeBtn.textContent = orig; }, 2000);
  }).catch(() => {
    alert(summary);
  });
});

renderDashboard();
