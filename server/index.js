import { createApp } from './server.js';
import { SAMPLE_STAFF } from '../data/sample-staff.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '127.0.0.1';

// Swap this loader for the real read-only staff dataset when MetroBlue provides it.
const app = createApp({ loadStaff: async () => SAMPLE_STAFF });
app.listen(port, host, () => console.log(`Staff directory running at http://${host}:${port}`));
