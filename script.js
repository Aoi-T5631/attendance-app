// 選択した日付を管理するオブジェクト { 'YYYY/MM/DD': 'absent' or 'late' }
let selectedDates = {};
let currentDateStr = '';
let currentDayEl = null;

// 表示中の月（0=今月、1=来月、2=再来月...）
let monthOffset = 0;

const SHEET_URL = 'https://docs.google.com/spreadsheets/d/1KTJpTJkeQyJtxqw5EtsKG3bcFXt5siXpMrLConrt0Bk/edit?gid=0#gid=0';
const GAS_URL = 'https://script.google.com/macros/s/AKfycbygWavO06OT_wZuYRrJJKBX9ko9hhLgVpRtwrnaaX5Y6ITaa5sTzIYaxZsJYB4LoNxF/exec';

// カレンダーを生成する
function generateCalendar() {
  const calendar = document.getElementById('calendar');
  const monthLabel = document.getElementById('monthLabel');
  calendar.innerHTML = '';

  const today = new Date();
  const base = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
  const year = base.getFullYear();
  const month = base.getMonth();

  monthLabel.textContent = `${year}年${month + 1}月`;

  // 曜日ラベル
  const dayLabels = ['日', '月', '火', '水', '木', '金', '土'];
  const labelClasses = ['sun', '', '', '', '', '', 'sat'];
  dayLabels.forEach((d, i) => {
    const label = document.createElement('div');
    label.classList.add('day-label');
    if (labelClasses[i]) label.classList.add(labelClasses[i]);
    label.textContent = d;
    calendar.appendChild(label);
  });

  // 月の最初の日の曜日分だけ空白
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  for (let i = 0; i < firstDayOfWeek; i++) {
    const empty = document.createElement('div');
    empty.classList.add('day', 'empty');
    calendar.appendChild(empty);
  }

  // 月の日数分だけ生成
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const dateObj = new Date(year, month, day);
    const dateStr = formatDate(dateObj);
    const dayOfWeek = dateObj.getDay();

    const dayEl = document.createElement('div');
    dayEl.classList.add('day');
    dayEl.textContent = day;
    dayEl.dataset.date = dateStr;

    if (dayOfWeek === 0) dayEl.classList.add('sunday');
    if (dayOfWeek === 6) dayEl.classList.add('saturday');

    // すでに選択済みの日は色を復元
    if (selectedDates[dateStr]) {
      dayEl.classList.add(selectedDates[dateStr]);
    }

    dayEl.addEventListener('click', () => openPopup(dateStr, dayEl));
    calendar.appendChild(dayEl);
  }
}

// 日付のフォーマット（YYYY/MM/DD）
function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}/${m}/${d}`;
}

// ポップアップを開く
function openPopup(dateStr, dayEl) {
  currentDateStr = dateStr;
  currentDayEl = dayEl;
  document.getElementById('popupDate').textContent = `${dateStr} の予定`;
  document.getElementById('popupOverlay').classList.add('active');
}

// ポップアップを閉じる
function closePopup() {
  document.getElementById('popupOverlay').classList.remove('active');
}

// 欠席を選択
document.getElementById('btnAbsent').addEventListener('click', () => {
  setStatus(currentDateStr, currentDayEl, 'absent');
  closePopup();
});

// 遅刻を選択
document.getElementById('btnLate').addEventListener('click', () => {
  setStatus(currentDateStr, currentDayEl, 'late');
  closePopup();
});

// キャンセル（選択済みなら解除）
document.getElementById('btnCancel').addEventListener('click', () => {
  if (selectedDates[currentDateStr]) {
    delete selectedDates[currentDateStr];
    currentDayEl.classList.remove('absent', 'late');
    updateSelectedDisplay();
  }
  closePopup();
});

// ステータスをセット
function setStatus(dateStr, dayEl, status) {
  selectedDates[dateStr] = status;
  dayEl.classList.remove('absent', 'late');
  dayEl.classList.add(status);
  updateSelectedDisplay();
}

// 選択日一覧を更新
function updateSelectedDisplay() {
  const display = document.getElementById('selectedDates');
  const keys = Object.keys(selectedDates).sort();

  if (keys.length === 0) {
    display.textContent = 'まだ選択されていません';
    return;
  }

  display.innerHTML = keys.map(date => {
    const status = selectedDates[date];
    const label = status === 'absent' ? '❌ 欠席' : '⏰ 遅刻';
    const color = status === 'absent' ? '#e53e3e' : '#d69e2e';
    return `<span style="color:${color};font-weight:bold;">${date}：${label}</span>`;
  }).join('<br>');
}

// 送信ボタン
document.getElementById('submitBtn').addEventListener('click', function () {
  const name = document.getElementById('name').value.trim();
  const note = document.getElementById('note').value.trim();
  const message = document.getElementById('message');

  if (!name) {
    message.style.color = '#e53e3e';
    message.textContent = '⚠️ お名前を入力してください';
    return;
  }

  const absentDates = Object.keys(selectedDates)
    .filter(d => selectedDates[d] === 'absent')
    .sort()
    .join(',');

  const lateDates = Object.keys(selectedDates)
    .filter(d => selectedDates[d] === 'late')
    .sort()
    .join(',');

  const params = new URLSearchParams();
  params.append('name', name);
  params.append('absentDates', absentDates);
  params.append('lateDates', lateDates);
  params.append('note', note);

  message.style.color = '#4299e1';
  message.textContent = '送信中...';

  fetch(GAS_URL, {
    method: 'POST',
    body: params
  })
    .then(response => response.text())
    .then(() => {
      message.style.color = '#48bb78';
      message.innerHTML = `✅ 回答が完了しました！<br><br>
        <a href="${SHEET_URL}" target="_blank" style="color:#4299e1;">
          📊 スプレッドシートで回答を確認する
        </a>`;

      // フォームをリセット
      selectedDates = {};
      document.getElementById('name').value = '';
      document.getElementById('note').value = '';
      document.querySelectorAll('.day.absent, .day.late').forEach(el => {
        el.classList.remove('absent', 'late');
      });
      document.getElementById('selectedDates').textContent = 'まだ選択されていません';
    })
    .catch(() => {
      message.style.color = '#e53e3e';
      message.textContent = '❌ 送信に失敗しました。もう一度お試しください。';
    });
});

// 月切り替えボタン
document.getElementById('prevMonth').addEventListener('click', () => {
  if (monthOffset > 0) {
    monthOffset--;
    generateCalendar();
  }
});

document.getElementById('nextMonth').addEventListener('click', () => {
  monthOffset++;
  generateCalendar();
});

// 初期化
generateCalendar();