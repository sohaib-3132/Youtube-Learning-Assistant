import { sendMessage } from '../lib/messaging';
import { getSettings, saveSettings } from '../lib/storage';
import { getApiKeyStatus } from '../lib/storage';

const apiKeyInput = document.getElementById('api-key-input') as HTMLInputElement;
const saveKeyBtn = document.getElementById('save-key-btn') as HTMLButtonElement;
const clearKeyBtn = document.getElementById('clear-key-btn') as HTMLButtonElement;
const keyStatus = document.getElementById('key-status') as HTMLDivElement;
const maskedKeyEl = document.getElementById('masked-key') as HTMLElement;
const validationStatus = document.getElementById('validation-status') as HTMLDivElement;
const explainDepth = document.getElementById('explain-depth') as HTMLSelectElement;
const preferredLanguage = document.getElementById('preferred-language') as HTMLInputElement;
const saveSettingsBtn = document.getElementById('save-settings-btn') as HTMLButtonElement;

async function loadKeyStatus(): Promise<void> {
  let status;
  try {
    status = await sendMessage({ type: 'GET_API_KEY_STATUS' });
  } catch {
    status = await getApiKeyStatus();
  }

  if (status.hasKey && status.maskedKey) {
    keyStatus.classList.remove('hidden');
    maskedKeyEl.textContent = status.maskedKey;
    clearKeyBtn.classList.remove('hidden');
  } else {
    keyStatus.classList.add('hidden');
    clearKeyBtn.classList.add('hidden');
  }
}

async function loadSettings(): Promise<void> {
  const settings = await getSettings();
  explainDepth.value = settings.explainDepth;
  preferredLanguage.value = settings.preferredLanguage;
}

function showValidation(message: string, type: 'success' | 'error'): void {
  validationStatus.textContent = message;
  validationStatus.className = `validation-status ${type}`;
  validationStatus.classList.remove('hidden');
}

saveKeyBtn.addEventListener('click', async () => {
  const apiKey = apiKeyInput.value.trim();
  if (!apiKey) {
    showValidation('Please enter an API key.', 'error');
    return;
  }

  saveKeyBtn.disabled = true;
  saveKeyBtn.textContent = 'Validating…';
  validationStatus.classList.add('hidden');

  try {
    const result = await sendMessage({ type: 'VALIDATE_API_KEY', apiKey });

    if (result.valid) {
      showValidation('API key validated and saved successfully.', 'success');
      apiKeyInput.value = '';
      await loadKeyStatus();
    } else {
      showValidation(result.error ?? 'Invalid API key.', 'error');
    }
  } catch {
    showValidation('Failed to validate API key. Check your connection.', 'error');
  } finally {
    saveKeyBtn.disabled = false;
    saveKeyBtn.textContent = 'Save & Validate';
  }
});

clearKeyBtn.addEventListener('click', async () => {
  if (!confirm('Remove your API key from this device?')) return;

  await sendMessage({ type: 'CLEAR_API_KEY' });
  apiKeyInput.value = '';
  validationStatus.classList.add('hidden');
  await loadKeyStatus();
});

saveSettingsBtn.addEventListener('click', async () => {
  await saveSettings({
    explainDepth: explainDepth.value as 'simple' | 'expert',
    preferredLanguage: preferredLanguage.value.trim() || 'en',
  });
  showValidation('Preferences saved.', 'success');
});

loadKeyStatus();
loadSettings();
