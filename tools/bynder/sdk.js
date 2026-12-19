/**
 * Loads the Experience Workspace SDK. `?nx=sclive` on the panel URL loads the da-nx branch build
 * instead of da.live, as the structured content editor's own extensions do, to use the record
 * actions before they ship. The CSP allows only that branch host.
 */
import { readyEvent } from './handshake.js';

export const SDK_URL = 'https://da.live/nx/utils/sdk.js';
const BRANCH_SDKS = { sclive: 'https://sclive--da-nx--adobe.aem.live/nx/utils/sdk.js' };

export function sdkUrl(search) {
  return BRANCH_SDKS[new URLSearchParams(search).get('nx')] ?? SDK_URL;
}

/** Resolves like DA_SDK. A `ready` message that came before the SDK loaded is replayed to it. */
export async function loadSdk(search = window.location.search) {
  const { default: DA_SDK } = await import(sdkUrl(search));
  const event = readyEvent();
  if (event) window.dispatchEvent(new MessageEvent('message', { data: event.data, ports: [...event.ports] }));
  return DA_SDK;
}
