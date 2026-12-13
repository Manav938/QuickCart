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

function validateMongoUri(uri) {
  if (typeof uri !== 'string' || (!uri.startsWith('mongodb://') && !uri.startsWith('mongodb+srv://'))) {
    throw new Error('MONGODB_URI must be a valid mongodb:// or mongodb+srv:// connection string.');
  }

  let isLocal = false;
  try {
    const parsed = new URL(uri);
    isLocal =
      parsed.protocol === 'mongodb:' &&
      (parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost');
  } catch {
    isLocal = false;
  }

  return { isLocal };
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI || DEFAULT_URI;

  let isLocal = process.env.NODE_ENV !== 'production';
  try {
    ({ isLocal } = validateMongoUri(uri));
    await mongoose.connect(uri, { serverSelectionTimeoutMS: isLocal ? 4000 : 10000 });
    connectionMode = isLocal ? 'local' : 'atlas';
    const dbName = mongoose.connection.name;
    const hostInfo = mongoose.connection.port
      ? `${mongoose.connection.host}:${mongoose.connection.port}`
      : mongoose.connection.host;
    console.log(`[db] Connected to ${isLocal ? 'local' : 'MongoDB Atlas'} database "${dbName}" (${hostInfo})`);
    return { mode: connectionMode, uri, dbName };
  } catch (err) {
    connectionMode = 'unconnected';
    console.error(`[db] ${isLocal ? 'Local ' : ''}MongoDB connection failed.`);
    console.error(`[db] ${err.message}`);
    if (isLocal) {
      console.error(localMongoHelp());
    }
    const wrapped = new Error(
      `${isLocal ? 'Local MongoDB' : 'MongoDB'} is unavailable. The API will not start. ${err.message}`
    );
    wrapped.cause = err;
    throw wrapped;
  }
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('[db] Disconnected from MongoDB.');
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
