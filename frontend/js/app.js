const intro = document.getElementById('intro');
const letter = document.getElementById('letterScreen');
const choices = document.getElementById('choiceScreen');
const result = document.getElementById('resultScreen');
const forgivenessScreen = document.getElementById('forgivenessScreen');
const resultImage = document.querySelector('.result-image');
const audio = document.getElementById('backgroundMusic');
const musicControl = document.getElementById('musicControl');
const musicLabel = document.getElementById('musicLabel');

function showScreen(screen) {
  [intro, letter, choices, result, forgivenessScreen].forEach((item) => {
    item.classList.remove('active');
    item.setAttribute('aria-hidden', 'true');
  });
  intro.classList.toggle('hidden', screen !== intro);
  screen.classList.add('active');
  screen.setAttribute('aria-hidden', 'false');
  window.scrollTo(0, 0);
}

document.getElementById('openLetter').addEventListener('click', () => {
  showScreen(letter);
  audio.play().catch(() => {});
  updateMusicButton();
});

document.getElementById('showChoices').addEventListener('click', () => showScreen(choices));

function updateMusicButton() {
  const playing = !audio.paused;
  musicControl.classList.toggle('paused', !playing);
  musicLabel.textContent = playing ? 'The Reason - Hoobastank' : 'Play our song';
}

musicControl.addEventListener('click', () => {
  if (audio.paused) audio.play().catch(() => {});
  else audio.pause();
  updateMusicButton();
});
audio.addEventListener('play', updateMusicButton);
audio.addEventListener('pause', updateMusicButton);

document.querySelectorAll('.choice-card').forEach((card) => {
  card.addEventListener('click', () => {
    const answer = card.dataset.answer;
    const payload = { answer, timestamp: new Date().toISOString() };

    const localAnswers = JSON.parse(localStorage.getItem('apologyAnswers') || '[]');
    localAnswers.push(payload);
    localStorage.setItem('apologyAnswers', JSON.stringify(localAnswers));

    const copy = {
      'I forgive you': ['THANK YOU, BEB', 'I promise to listen better.', "Your forgiveness means more than I can explain. I'll be patient and grow from this."],
      'I need time': ['I UNDERSTAND', 'Thank you for your honesty.', "I respect your answer. I'll give you all the time and space you need."],
      "I'm not ready": ['I HEAR YOU', "I'll respect your feelings.", "I won't pressure you. Thank you for telling me honestly."]
    }[answer];
    const images = {
      'I forgive you': ['./img/forgive.png', 'A happy cat celebrating forgiveness'],
      'I need time': ['./img/needtime.png', 'A cat asking for time'],
      "I'm not ready": ['./img/cry.png', 'A sad apologetic character']
    }[answer];

    document.getElementById('resultEyebrow').textContent = copy[0];
    document.getElementById('resultTitle').textContent = copy[1];
    document.getElementById('resultMessage').textContent = copy[2];
    if (answer === 'I forgive you') {
      showScreen(forgivenessScreen);
    } else {
      resultImage.src = images[0];
      resultImage.alt = images[1];
      showScreen(result);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    fetch('../backend/api.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal
    })
      .then((response) => {
        if (!response.ok) throw new Error(`Answer sync failed (${response.status})`);
      })
      .catch(() => {
        const toast = document.getElementById('toast');
        toast.textContent = 'Saved on this device; server sync failed';
        toast.classList.add('show');
      })
      .finally(() => clearTimeout(timeout));
  });
});

document.getElementById('backToLetter').addEventListener('click', () => showScreen(letter));
document.getElementById('backToLetterFromForgiveness').addEventListener('click', () => showScreen(letter));

for (let i = 0; i < 12; i++) {
  const petal = document.createElement('span');
  petal.className = 'petal';
  petal.style.left = `${Math.random() * 100}vw`;
  petal.style.top = `${-20 - Math.random() * 70}vh`;
  petal.style.animationDuration = `${12 + Math.random() * 15}s`;
  petal.style.animationDelay = `${Math.random() * -20}s`;
  document.getElementById('petals').appendChild(petal);
}

const blossoms = ['✿', '❀', '✽', '❁', '✿', '❀'];
blossoms.forEach((blossom, index) => {
  const flower = document.createElement('span');
  flower.className = 'flower';
  flower.textContent = blossom;
  flower.style.left = `${8 + Math.random() * 84}vw`;
  flower.style.top = `${10 + Math.random() * 78}vh`;
  flower.style.animationDelay = `${Math.random() * -4}s`;
  flower.style.animationDuration = `${4 + Math.random() * 3}s`;
  flower.style.setProperty('--flower-size', `${20 + (index % 3) * 7}px`);
  document.getElementById('petals').appendChild(flower);
});
