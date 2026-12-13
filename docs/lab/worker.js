import { attest, encrypted } from './crypto.js';

self.onmessage = async ({ data }) => {
  try {
    const result =
      data.kind === 'quantaveil' ? await attest(data.age, data.threshold, data.edit) : await encrypted(data);
    self.postMessage({ result });
  } catch (err) {
    self.postMessage({ error: err.message || 'The browser could not run this calculation.' });
  }
};
