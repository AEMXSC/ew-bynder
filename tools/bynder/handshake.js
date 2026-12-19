/**
 * Loaded as its own module script, before the panel's module graph, so the host's one `ready`
 * message is caught even when it arrives before the SDK chosen by sdk.js has loaded.
 */
let captured = null;

function onMessage(event) {
  if (event.source !== window.parent || !event.data?.ready || !event.ports?.length) return;
  captured = event;
  window.removeEventListener('message', onMessage);
}

if (typeof window !== 'undefined' && window.parent !== window) window.addEventListener('message', onMessage);

export const readyEvent = () => captured;
