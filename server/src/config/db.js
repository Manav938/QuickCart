import mongoose from 'mongoose';

const DEFAULT_URI = 'mongodb://127.0.0.1:27017/quickcart';

let connectionMode = 'unconnected';

function localMongoHelp() {
  return [
    'QuickCart requires MongoDB Community Server running on this computer.',
    'This project does not use MongoDB Atlas, any cloud database, or an in-memory database.',
    '',
    'Expected connection:',
    '  mongodb://127.0.0.1:27017/quickcart',
    '',
    'Install and start MongoDB on Windows:',
    '  1. Download MongoDB Community Server:',
    '     https://www.mongodb.com/try/download/community',
    '  2. Run the Windows MSI installer and choose the Complete setup.',
    '  3. On the service configuration step, install MongoDB as a Windows service.',
    '  4. Start the service from an elevated PowerShell or Command Prompt:',
    '       net start MongoDB',
    '     Or open services.msc and start the service named MongoDB.',
    '  5. Confirm it is listening:',
    '       mongosh --eval "db.runCommand({ ping: 1 })"',
    '     You can also check that Windows is listening on port 27017.',
    '  6. Keep MONGODB_URI=mongodb://127.0.0.1:27017/quickcart in server/.env',
    '     and start the backend again.',
  ].join('\n');
}

function assertLocalUri(uri) {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(`MONGODB_URI is not a valid MongoDB URL: ${uri}`);
  }

  const isLocalHost = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
  const isStandardProtocol = parsed.protocol === 'mongodb:';
  if (!isStandardProtocol || !isLocalHost || /mongodb\.net|atlas/i.test(uri)) {
    throw new Error(
      'Refusing a remote or cloud MongoDB connection. Set MONGODB_URI=mongodb://127.0.0.1:27017/quickcart'
    );
  }
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI || DEFAULT_URI;

  try {
    assertLocalUri(uri);
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 });
    connectionMode = 'local';
    const dbName = mongoose.connection.name;
    console.log(`[db] Connected to local MongoDB database "${dbName}" (${mongoose.connection.host}:${mongoose.connection.port})`);
    return { mode: connectionMode, uri, dbName };
  } catch (err) {
    connectionMode = 'unconnected';
    console.error('[db] Local MongoDB connection failed.');
    console.error(`[db] ${err.message}`);
    console.error(localMongoHelp());
    const wrapped = new Error(`Local MongoDB is unavailable. The API will not start. ${err.message}`);
    wrapped.cause = err;
    throw wrapped;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[db] Disconnected from local MongoDB.');
  }
  connectionMode = 'unconnected';
}

export function getDBStatus() {
  return {
    mode: connectionMode,
    readyState: mongoose.connection.readyState,
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
    port: mongoose.connection.port || null,
  };
}
