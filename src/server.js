import config from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

const server = app.listen(config.port, config.host, () => {
  console.log(`صرافی میرداماد | http://${config.host}:${config.port} (${config.nodeEnv})`);
});

const shutdown = (signal) => () => {
  console.log(`\n${signal} received, shutting down...`);
  server.close(() => process.exit(0));
};

process.on('SIGINT', shutdown('SIGINT'));
process.on('SIGTERM', shutdown('SIGTERM'));
