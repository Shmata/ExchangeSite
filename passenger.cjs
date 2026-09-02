/**
 * Startup file for Phusion Passenger (cPanel → Setup Node.js App).
 *
 * Passenger loads the startup file with require(), while this project is ESM,
 * so this CommonJS shim dynamically imports the real server. Set the cPanel
 * field "Application startup file" to `passenger.cjs`.
 */
'use strict';

import('./src/server.js').catch((error) => {
  console.error('Mirdamad Exchange failed to start:', error);
  process.exit(1);
});
