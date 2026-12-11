import { app } from './app.js';
import { config } from './config.js';
import { db } from './db.js';

const server = app.listen(config.PORT, () =>
  console.log('Sweety API listening on port ' + config.PORT),
);

function shutdown() {
  server.close(async () => {
    await db.$disconnect();
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
