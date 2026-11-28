const allowedAnswers = ['I forgive you', 'I need time', "I'm not ready"];
let loadingAnswers = false;
let mutatingAnswer = false;
let editingAnswer = false;

async function loadAnswers() {
  if (loadingAnswers || mutatingAnswer || editingAnswer) return;
  loadingAnswers = true;

  const status = document.querySelector('.status');
  const statusLabel = status.lastChild;
  let answers;
  let serverAvailable = false;
  let sessionExpired = false;
  let timeout;

  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 3000);
    const response = await fetch('../backend/api.php', { signal: controller.signal });
    if (response.status === 401) {
      sessionExpired = true;
      throw new Error('Admin login required');
    }
    if (!response.ok) throw new Error(`Answer check failed (${response.status})`);
    const data = await response.json();
    if (!data.ok || !Array.isArray(data.answers)) throw new Error('Invalid answer response');
    answers = data.answers;
    serverAvailable = true;
    status.classList.remove('offline');
    statusLabel.textContent = ' Monitoring answers';
    showDashboardMessage('');
  } catch (_) {
    if (sessionExpired) {
      answers = [];
      status.classList.add('offline');
      statusLabel.textContent = ' Admin login required';
      showDashboardMessage('Your admin session expired. Reload the page and sign in again.');
    } else {
      try {
        const savedAnswers = JSON.parse(localStorage.getItem('apologyAnswers') || '[]');
        if (!Array.isArray(savedAnswers)) throw new Error('Invalid saved answers');
        answers = savedAnswers.map((item) => ({
          answer: item.answer,
          timestamp: item.timestamp
        }));
      } catch (_) {
        answers = [];
        status.classList.add('offline');
        statusLabel.textContent = ' Unable to load answers';
      }
      if (statusLabel.textContent !== ' Unable to load answers') {
        status.classList.add('offline');
        statusLabel.textContent = ' Showing saved answers (server unavailable)';
      }
    }
  } finally {
    clearTimeout(timeout);
    loadingAnswers = false;
  }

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
    row.dataset.id = serverAvailable && item.id ? String(item.id) : '';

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

function showDashboardMessage(message) {
  const element = document.getElementById('dashboardMessage');
  element.textContent = message;
  element.hidden = !message;
  element.classList.toggle('is-error', Boolean(message));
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
  let timeout;
  let saved = false;

  try {
    const controller = new AbortController();
    timeout = setTimeout(() => controller.abort(), 3000);
    const response = await fetch('../backend/api.php', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      throw new Error(data.error || `Request failed (${response.status})`);
    }
    saved = true;
    showDashboardMessage('');
  } catch (error) {
    const action = method === 'DELETE' ? 'delete' : 'save';
    const reason = error.name === 'AbortError' ? 'The request timed out.' : error.message;
    showDashboardMessage(`Could not ${action} the response. ${reason}`);
  } finally {
    clearTimeout(timeout);
    mutatingAnswer = false;
    button.disabled = false;
    button.textContent = originalLabel;
  }

  if (saved) {
    editingAnswer = false;
    await loadAnswers();
  }
}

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

document.getElementById('refreshButton').addEventListener('click', loadAnswers);
loadAnswers();
setInterval(loadAnswers, 10000);
