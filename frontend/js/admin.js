const allowedAnswers = ['I forgive you', 'I need time', "I'm not ready"];
const apiUrl = '../backend/api.php';
const loginUrl = '../backend/admin-login.php';
const logoutUrl = '../backend/admin-logout.php';
const loginView = document.getElementById('loginView');
const dashboardView = document.getElementById('dashboardView');
const loginForm = document.getElementById('loginForm');
const loginError = document.getElementById('loginError');
let loadingAnswers = false;
let mutatingAnswer = false;
let editingAnswer = false;

function showLogin(message = '') {
  loginView.hidden = false;
  dashboardView.hidden = true;
  loginError.textContent = message;
  loginError.hidden = !message;
  if (!message) document.getElementById('adminPassword').focus();
}

function showDashboard() {
  loginView.hidden = true;
  dashboardView.hidden = false;
}

function showDashboardMessage(message) {
  const element = document.getElementById('dashboardMessage');
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle('is-error', Boolean(message));
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`The server returned an invalid response (${response.status}).`);
  }
  if (!response.ok || !data.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function loadAnswers(initial = false) {
  if (loadingAnswers || mutatingAnswer || editingAnswer) return;
  loadingAnswers = true;
  const status = document.querySelector('.status');
  const statusLabel = status.lastChild;

  try {
    const data = await requestJson(apiUrl);
    if (!Array.isArray(data.answers)) throw new Error('The server returned an invalid answer list.');
    showDashboard();
    status.classList.remove('offline');
    statusLabel.textContent = ' Monitoring answers';
    showDashboardMessage('');
    renderAnswers(data.answers);
  } catch (error) {
    if (error.status === 401) {
      showLogin();
    } else if (initial) {
      showLogin(`Could not verify admin access. ${error.message}`);
    } else {
      showDashboard();
      status.classList.add('offline');
      statusLabel.textContent = ' Unable to load answers';
      showDashboardMessage(`Could not load responses. ${error.message}`);
    }
  } finally {
    loadingAnswers = false;
  }
}

function renderAnswers(answers) {
  document.getElementById('totalCount').textContent = answers.length;
  document.getElementById('forgivenCount').textContent = answers.filter((item) => item.answer === 'I forgive you').length;
  document.getElementById('timeCount').textContent = answers.filter((item) => item.answer === 'I need time').length;
  document.getElementById('readyCount').textContent = answers.filter((item) => item.answer === "I'm not ready").length;

  const body = document.getElementById('answersBody');
  const empty = document.getElementById('emptyState');
  body.replaceChildren();
  empty.style.display = answers.length ? 'none' : 'flex';

  answers.forEach((item) => {
    const row = document.createElement('tr');
    row.dataset.id = String(item.id || '');

    const answerCell = document.createElement('td');
    const pill = document.createElement('span');
    pill.className = `answer-pill ${item.answer === 'I need time' ? 'time' : item.answer === "I'm not ready" ? 'ready' : ''}`;
    pill.textContent = item.answer;
    answerCell.appendChild(pill);

    const dateCell = document.createElement('td');
    const date = new Date(item.timestamp);
    dateCell.textContent = Number.isNaN(date.getTime()) ? String(item.timestamp || '') : date.toLocaleString();

    const receivedCell = document.createElement('td');
    const received = document.createElement('span');
    received.className = 'received-status';
    received.textContent = '● Received';
    receivedCell.appendChild(received);

    const actionsCell = document.createElement('td');
    actionsCell.className = 'row-actions';
    if (row.dataset.id) {
      actionsCell.append(
        createActionButton('edit', 'Edit', '', item.answer),
        createActionButton('delete', 'Delete', 'danger', item.answer)
      );
    } else {
      actionsCell.textContent = '—';
    }

    row.append(answerCell, dateCell, receivedCell, actionsCell);
    body.appendChild(row);
  });
}

function createActionButton(action, label, variant, answer) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.action = action;
  button.className = `row-action ${variant}`.trim();
  button.textContent = label;
  button.setAttribute('aria-label', `${label} response: ${answer}`);
  return button;
}

function startEditing(row) {
  const currentAnswer = row.cells[0].querySelector('.answer-pill').textContent;
  const select = document.createElement('select');
  select.className = 'answer-edit-select';
  select.setAttribute('aria-label', 'Edit response');
  allowedAnswers.forEach((answer) => {
    const option = document.createElement('option');
    option.value = answer;
    option.textContent = answer;
    select.appendChild(option);
  });
  select.value = currentAnswer;
  row.cells[0].replaceChildren(select);
  row.cells[3].replaceChildren(
    createActionButton('save', 'Save', 'primary', currentAnswer),
    createActionButton('cancel', 'Cancel', '', currentAnswer)
  );
  editingAnswer = true;
  select.focus();
}

async function mutateAnswer(button, method, payload) {
  if (mutatingAnswer) return;
  mutatingAnswer = true;
  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = method === 'DELETE' ? 'Deleting…' : 'Saving…';
  let saved = false;

  try {
    await requestJson(apiUrl, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    saved = true;
    showDashboardMessage('');
  } catch (error) {
    if (error.status === 401) {
      showLogin();
    } else {
      const action = method === 'DELETE' ? 'delete' : 'save';
      showDashboardMessage(`Could not ${action} the response. ${error.message}`);
    }
  } finally {
    mutatingAnswer = false;
    button.disabled = false;
    button.textContent = originalLabel;
  }

  if (saved) {
    editingAnswer = false;
    await loadAnswers();
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button[type="submit"]');
  button.disabled = true;
  loginError.hidden = true;

  try {
    await requestJson(loginUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: new FormData(loginForm).get('password') })
    });
    loginForm.reset();
    showDashboard();
    await loadAnswers();
  } catch (error) {
    loginError.textContent = error.message;
    loginError.hidden = false;
  } finally {
    button.disabled = false;
  }
});

document.getElementById('logoutForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  try {
    await requestJson(logoutUrl, { method: 'POST' });
    showLogin();
  } catch (error) {
    showDashboardMessage(`Could not sign out. ${error.message}`);
  }
});

document.getElementById('answersBody').addEventListener('click', async (event) => {
  const button = event.target.closest('button[data-action]');
  if (!button || mutatingAnswer) return;

  const row = button.closest('tr');
  const id = row.dataset.id;
  if (button.dataset.action === 'edit') {
    startEditing(row);
  } else if (button.dataset.action === 'cancel') {
    editingAnswer = false;
    await loadAnswers();
  } else if (button.dataset.action === 'save') {
    const answer = row.querySelector('.answer-edit-select').value;
    await mutateAnswer(button, 'PATCH', { id, answer });
  } else if (button.dataset.action === 'delete') {
    const answer = row.cells[0].textContent;
    if (window.confirm(`Delete her "${answer}" response permanently?`)) {
      await mutateAnswer(button, 'DELETE', { id });
    }
  }
});

document.getElementById('refreshButton').addEventListener('click', () => loadAnswers());
loadAnswers(true);
setInterval(() => {
  if (!dashboardView.hidden) loadAnswers();
}, 10000);
