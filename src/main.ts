import { createBaseRegistry } from './content';
import { createBrowserStorage, createMemoryStorage, createSaveRepository } from './persistence';
import { createStore } from './app/store';
import { renderApp } from './app/components/shell';
import { bindActions } from './app/actions';

export function bootstrap() {
  const content = createBaseRegistry();
  const storage = createBrowserStorage() ?? createMemoryStorage();
  const repository = createSaveRepository(storage, content);
  const store = createStore({ content, repository });
  store.subscribe((app) => renderApp(app, content));
  bindActions(store, content);
  renderApp(store.get(), content);
  repository.save(store.get().state);
  if (store.get().state.gameOver) {
    store.setUi({ modal: { type: 'ending' } });
  }
  return store;
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { bootstrap(); });
  } else {
    bootstrap();
  }
}