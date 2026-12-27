import { measure } from './bench.js';
onmessage = e => postMessage({ id: e.data.id, out: measure(e.data.build) });
