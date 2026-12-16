// Public configuration. Nothing here is secret: tokens are pasted by the user at runtime.
import { tx } from './i18n.js';

// URL of the deployed relay Worker (worker/relay.js), without a trailing slash.
// Left empty until the Worker is deployed; the page then asks for it on the Connect form.
export const RELAY_URL = 'https://kobo-relay.atorresferreira.workers.dev';

export const KOBO_SERVER_LABEL = tx`Servidor UE do KoboToolbox`;

// Shared login (gate.js): only a salted hash, never the credentials. README says how to change it.
export const LOGIN = { salt: 'b52431263109291fe9756f830afefe12', hash: '40555d6d3f3859d3bfaf0b3fa1bb8b86352a71845f62c1c2bdd8a82ff8833621' };
