import { ext } from './api';
import { PROVIDERS, originsOf } from './providers';
import { addServer, ownServers, removeServer, serverOrigin } from './servers';

const list = document.getElementById('providers')!;
const status = document.getElementById('status')!;
const focus = location.hash.slice(1);

async function render() {
  const rows = await Promise.all(
    Object.entries(PROVIDERS).map(async ([id, p]) => {
      const has = await ext.permissions.contains({ origins: originsOf(p) });
      const li = document.createElement('li');
      if (id === focus) li.className = 'focus';
      const label = document.createElement('span');
      const state = document.createElement('small');
      state.textContent = has ? 'Allowed' : 'Not allowed';
      label.append(p.name, state);
      const button = document.createElement('button');
      button.textContent = has ? 'Remove access' : 'Agree and allow';
      button.setAttribute('aria-label', `${button.textContent}: ${p.name}`);
      if (has) button.className = 'remove';
      // permissions.request must run inside this click handler (a user gesture).
      button.onclick = async () => {
        const done = await (has ? ext.permissions.remove({ origins: originsOf(p) }) : ext.permissions.request({ origins: originsOf(p) }));
        if (done) status.textContent = has ? `ScroSync can no longer read ${p.name}.` : `${p.name} is allowed. Go back to ScroSync and reload the page.`;
        await render();
      };
      li.append(label, button);
      return li;
    }),
  );
  list.replaceChildren(...rows);
}

const servers = document.getElementById('servers')!;
const serverStatus = document.getElementById('server-status')!;
const address = document.getElementById('address') as HTMLInputElement;

async function renderServers() {
  const rows = (await ownServers(ext)).map((origin) => {
    const li = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = origin;
    const button = document.createElement('button');
    button.textContent = 'Remove';
    button.className = 'remove';
    button.setAttribute('aria-label', `Remove ${origin}`);
    button.onclick = async () => {
      await removeServer(ext, origin);
      serverStatus.textContent = `${origin} can no longer use the extension.`;
      await renderServers();
    };
    li.append(label, button);
    return li;
  });
  servers.replaceChildren(...rows);
}

// addServer asks the browser for access, so nothing may wait before it (a user gesture).
document.getElementById('add')!.onsubmit = async (e) => {
  e.preventDefault();
  const origin = serverOrigin(address.value);
  if (!origin) {
    serverStatus.textContent = 'Enter an address that starts with https://. Only a server on this computer can use http://localhost.';
    return;
  }
  if (!(await addServer(ext, origin))) return;
  address.value = '';
  serverStatus.textContent = `${origin} is added. Go back to ScroSync and reload the page.`;
  await renderServers();
};

void render();
void renderServers();
