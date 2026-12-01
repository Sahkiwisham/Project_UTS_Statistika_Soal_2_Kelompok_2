function parseNumberTokens(value) {
  const sections = String(value).replace(/^\uFEFF/, '').split(/[\s;]+/).filter(Boolean);
  const values = [];
  let invalidCount = 0;

  sections.forEach(section => {
    const commaCount = (section.match(/,/g) || []).length;
    const tokens = commaCount === 1 && /^[+-]?\d+,\d+(?:[eE][+-]?\d+)?$/.test(section)
      ? [section.replace(',', '.')]
      : section.split(',');

    tokens.forEach(token => {
      const trimmed = token.trim();
      if (!trimmed) return;

      const number = Number(trimmed);
      if (Number.isFinite(number)) values.push(number);
      else invalidCount += 1;
    });
  });

  return { values, invalidCount };
}

function parseData(value) {
  const parsed = parseNumberTokens(value);
  if (!parsed.values.length) return { data: [], error: 'Masukkan minimal satu angka.' };
  if (parsed.invalidCount) {
    return {
      data: [],
      error: 'Data hanya boleh berisi angka yang dipisahkan dengan koma, spasi, titik koma, atau baris baru.'
    };
  }

  return { data: parsed.values, error: '' };
}

function median(sorted) {
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function percentile(sorted, q) {
  if (sorted.length === 1) return sorted[0];
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const fraction = position - lower;
  return sorted[lower] + ((sorted[lower + 1] - sorted[lower]) * fraction);
}

function formatNumber(value) {
  if (!Number.isFinite(value)) return '-';
  return Number(value.toFixed(4)).toLocaleString('id-ID');
}

function calculateStats(data) {
  const sorted = [...data].sort((a, b) => a - b);
  const count = data.length;
  const sum = data.reduce((total, value) => total + value, 0);
  const mean = sum / count;
  const minimum = sorted[0];
  const maximum = sorted[count - 1];
  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const iqr = q3 - q1;
  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;

  const frequencies = new Map();
  data.forEach(value => frequencies.set(value, (frequencies.get(value) || 0) + 1));
  let highestFrequency = 0;
  frequencies.forEach(frequency => {
    if (frequency > highestFrequency) highestFrequency = frequency;
  });

  const modes = highestFrequency > 1
    ? [...frequencies.entries()]
      .filter(([, frequency]) => frequency === highestFrequency)
      .map(([value]) => value)
    : [];
  const squaredDifferences = data.reduce((total, value) => total + Math.pow(value - mean, 2), 0);
  const populationVariance = squaredDifferences / count;
  const sampleVariance = count > 1 ? squaredDifferences / (count - 1) : null;

  return {
    count,
    sum,
    mean,
    median: median(sorted),
    modes,
    minimum,
    maximum,
    range: maximum - minimum,
    q1,
    q3,
    iqr,
    lowerFence,
    upperFence,
    outliers: data.filter(value => value < lowerFence || value > upperFence),
    sampleVariance,
    populationVariance,
    sampleDeviation: sampleVariance === null ? null : Math.sqrt(sampleVariance),
    populationDeviation: Math.sqrt(populationVariance),
    frequencies
  };
}

const resultIds = [
  'out-count', 'out-sum', 'out-mean', 'out-median', 'out-mode', 'out-min',
  'out-max', 'out-range', 'out-q1', 'out-q3', 'out-iqr', 'out-outlier-bounds',
  'out-outlier-count', 'out-outlier-values', 'out-var-sample',
  'out-var-population', 'out-sd-sample', 'out-sd-population'
];

function clearCalculatedResults() {
  resultIds.forEach(id => {
    const element = document.getElementById(id);
    if (element) element.textContent = '-';
  });

  const chart = document.getElementById('frequency-chart');
  if (chart) chart.innerHTML = '<p class="text-sm text-slate-500">Belum ada data.</p>';
}

function calculateDescriptiveStats() {
  const input = document.getElementById('data-input');
  const error = document.getElementById('data-error');
  if (!input) return false;

  const parsed = parseData(input.value);
  if (error) {
    error.textContent = parsed.error;
    error.classList.toggle('hidden', !parsed.error);
  }
  if (parsed.error) {
    clearCalculatedResults();
    return false;
  }

  const stats = calculateStats(parsed.data);
  const output = {
    'out-count': stats.count,
    'out-sum': formatNumber(stats.sum),
    'out-mean': formatNumber(stats.mean),
    'out-median': formatNumber(stats.median),
    'out-mode': stats.modes.length ? stats.modes.map(formatNumber).join(', ') : 'Tidak ada modus',
    'out-min': formatNumber(stats.minimum),
    'out-max': formatNumber(stats.maximum),
    'out-range': formatNumber(stats.range),
    'out-q1': formatNumber(stats.q1),
    'out-q3': formatNumber(stats.q3),
    'out-iqr': formatNumber(stats.iqr),
    'out-outlier-bounds': `${formatNumber(stats.lowerFence)} - ${formatNumber(stats.upperFence)}`,
    'out-outlier-count': stats.outliers.length,
    'out-outlier-values': stats.outliers.length
      ? stats.outliers.map(formatNumber).join(', ')
      : 'Tidak ada outlier',
    'out-var-sample': formatNumber(stats.sampleVariance),
    'out-var-population': formatNumber(stats.populationVariance),
    'out-sd-sample': formatNumber(stats.sampleDeviation),
    'out-sd-population': formatNumber(stats.populationDeviation)
  };

  Object.entries(output).forEach(([id, value]) => {
    const element = document.getElementById(id);
    if (element) element.textContent = value;
  });

  renderFrequencyChart(stats.frequencies);
  return true;
}

function renderFrequencyChart(frequencies) {
  const chart = document.getElementById('frequency-chart');
  if (!chart) return;

  const entries = [...frequencies.entries()].sort((a, b) => a[0] - b[0]);
  const maximum = Math.max(...entries.map(([, frequency]) => frequency));

  chart.innerHTML = entries.map(([value, frequency]) => {
    const width = Math.max(8, (frequency / maximum) * 100);
    return `
      <div class="grid grid-cols-[52px_minmax(0,1fr)_24px] items-center gap-2 text-xs">
        <span class="font-mono text-slate-300">${formatNumber(value)}</span>
        <div class="h-5 rounded-md bg-slate-950 overflow-hidden">
          <div class="h-full rounded-md bg-gradient-to-r from-brand-600 to-cyan-500" style="width:${width}%"></div>
        </div>
        <strong class="text-right text-slate-300">${frequency}</strong>
      </div>
    `;
  }).join('');
}

document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('data-input');
  const fileInput = document.getElementById('csv-input');
  const fileStatus = document.getElementById('file-status');
  const error = document.getElementById('data-error');
  const calculateButton = document.getElementById('btn-hitung-deskriptif');
  const resetButton = document.getElementById('btn-reset-deskriptif');
  const presetButton = document.getElementById('btn-presets-deskriptif');

  if (calculateButton) calculateButton.addEventListener('click', () => {
    if (calculateDescriptiveStats()) showToast('Statistik deskriptif berhasil dihitung.', 'success');
  });

  if (input) input.addEventListener('input', calculateDescriptiveStats);

  if (fileInput) fileInput.addEventListener('change', () => {
    if (!input || !fileInput.files || !fileInput.files.length) return;

    const file = fileInput.files[0];
    if (fileStatus) fileStatus.textContent = '';
    if (error) {
      error.textContent = '';
      error.classList.add('hidden');
    }

    if (!file.size) {
      if (error) {
        error.textContent = 'File yang dipilih kosong.';
        error.classList.remove('hidden');
      }
      clearCalculatedResults();
      fileInput.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseNumberTokens(content);

      if (!parsed.values.length) {
        if (error) {
          error.textContent = 'Tidak ada angka valid di dalam file.';
          error.classList.remove('hidden');
        }
        clearCalculatedResults();
        fileInput.value = '';
        return;
      }

      input.value = parsed.values.join('\n');
      clearCalculatedResults();
      if (fileStatus) {
        const ignored = parsed.invalidCount
          ? `; ${parsed.invalidCount} nilai non-angka diabaikan`
          : '';
        fileStatus.textContent = `${file.name}: ${parsed.values.length} angka terbaca${ignored}. Tekan Hitung untuk memproses.`;
      }
      fileInput.value = '';
    };
    reader.onerror = () => {
      if (error) {
        error.textContent = 'File gagal dibaca. Silakan coba lagi.';
        error.classList.remove('hidden');
      }
      clearCalculatedResults();
      fileInput.value = '';
    };
    reader.readAsText(file);
  });

  if (resetButton) resetButton.addEventListener('click', () => {
    if (input) input.value = '';
    if (fileInput) fileInput.value = '';
    if (fileStatus) fileStatus.textContent = '';
    if (error) {
      error.textContent = '';
      error.classList.add('hidden');
    }
    clearCalculatedResults();
    showToast('Data telah direset.', 'info');
  });

  if (presetButton) presetButton.addEventListener('click', () => {
    if (!input) return;
    input.value = '68, 72, 75, 80, 80, 85, 88, 90';
    calculateDescriptiveStats();
    showToast('Contoh data dimuat.', 'success');
  });
});
