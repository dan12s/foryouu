<?php
session_start();
$password = 'beb2026';

if (isset($_POST['logout'])) {
    session_destroy();
    header('Location: admin.php');
    exit;
}

if (isset($_POST['password'])) {
    if (hash_equals($password, (string) $_POST['password'])) {
        $_SESSION['admin'] = true;
    } else {
        $loginError = 'Incorrect password';
    }
}

if (!isset($_SESSION['admin'])):
?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Login</title>
  <link rel="stylesheet" href="./css/admin.css">
</head>
<body class="login-body">
  <form class="login-card" method="post">
    <div class="login-mark">♡</div>
    <p class="eyebrow">PRIVATE ACCESS</p>
    <h1>Dashboard</h1>
    <?php if (!empty($loginError)): ?><p class="error"><?= htmlspecialchars($loginError) ?></p><?php endif; ?>
    <label>Password
      <input type="password" name="password" placeholder="Enter password" autofocus required>
    </label>
    <button type="submit">Open dashboard</button>
  </form>
</body>
</html>
<?php exit; endif; ?>
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Apology Dashboard</title>
  <link rel="stylesheet" href="./css/admin.css">
</head>
<body>
  <aside class="sidebar">
    <div class="brand"><span>♡</span> Beb Monitor</div>
    <nav>
      <a class="active" href="#"><span>◫</span> Overview</a>
      <a href="index.php"><span>↗</span> View letter</a>
    </nav>
    <form method="post">
      <button class="logout" name="logout" value="1">Sign out</button>
    </form>
  </aside>

  <main class="dashboard">
    <header>
      <div>
        <p class="eyebrow">APOLOGY LETTER</p>
        <h1>Good evening.</h1>
      </div>
      <div class="status"><span></span> Monitoring answers</div>
    </header>

    <section class="stats" id="stats">
      <article><small>TOTAL ANSWERS</small><strong id="totalCount">0</strong><span>All submissions</span></article>
      <article><small>FORGIVEN</small><strong id="forgivenCount">0</strong><span>I forgive you</span></article>
      <article><small>NEED TIME</small><strong id="timeCount">0</strong><span>Not yet ready</span></article>
      <article><small>NOT READY</small><strong id="readyCount">0</strong><span>Needs space</span></article>
    </section>

    <section class="answers-panel">
      <div class="panel-heading">
        <div><p class="eyebrow">LIVE RESPONSES</p><h2>Her answers</h2></div>
        <button id="refreshButton" type="button">↻ Refresh</button>
      </div>
      <p class="dashboard-message" id="dashboardMessage" role="status" aria-live="polite" hidden></p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ANSWER</th><th>RECEIVED</th><th>STATUS</th><th>ACTIONS</th></tr></thead>
          <tbody id="answersBody"></tbody>
        </table>
        <div class="empty" id="emptyState">
          <div>♡</div>
          <strong>No answers yet</strong>
          <span>Responses will appear here as soon as she chooses one.</span>
        </div>
      </div>
    </section>
  </main>

  <script src="./js/admin.js"></script>
</body>
</html>
