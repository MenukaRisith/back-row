import { join } from 'node:path';
import { createApp } from './src/app.js';
import { openDatabase } from './src/db.js';
import { fillProgramme, seed } from './src/seed.js';

const dataDir = process.env.DATA_DIR ?? join(import.meta.dirname, 'data');
const port = Number(process.env.PORT ?? 3000);

const db = openDatabase(join(dataDir, 'backrow.db'));
await seed(db);
setInterval(() => fillProgramme(db), 60 * 60 * 1000).unref();

createApp(db, join(dataDir, 'uploads')).listen(port, () => console.log(`Back Row is open at http://localhost:${port}`));
