/** Dark unless this device has chosen light. The colours are in styles.css. */
const KEY = 'trackstar-theme';

export function isLight(): boolean {
  try {
    return localStorage.getItem(KEY) === 'light';
  } catch {
    return false;
  }
}

function apply(light: boolean) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#ffffff' : '#000000');
}

export function setLight(light: boolean) {
  apply(light);
  try {
    localStorage.setItem(KEY, light ? 'light' : 'dark');
  } catch {
    // Storage is off: the choice lasts until the page is reloaded.
  }
}

apply(isLight());
