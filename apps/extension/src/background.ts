import { ext } from './api';
import { registerServers } from './servers';
import { createWorker } from './worker';

void createWorker(ext).sweep();

// The options page says what is read and where it goes, and nothing is read before the user agrees there.
ext.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === 'install') void ext.runtime.openOptionsPage();
  else void registerServers(ext);
});
ext.action.onClicked.addListener(() => void ext.runtime.openOptionsPage());
