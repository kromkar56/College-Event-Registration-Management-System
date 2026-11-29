const fs = require('fs');
const path = require('path');

// Using a JSON file keeps the project easy to run without a database server.
// For a bigger deployment this is the only file that would need to change.
const dataDir = path.join(__dirname, '..', 'data');
const dbFile = path.join(dataDir, 'db.json');

function emptyData() {
  return {
    users: [],
    events: [],
    registrations: [],
    counters: { users: 0, events: 0, registrations: 0 }
  };
}

function ensureFile() {
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  if (!fs.existsSync(dbFile)) {
    fs.writeFileSync(dbFile, JSON.stringify(emptyData(), null, 2), 'utf8');
  }
}

function read() {
  ensureFile();
  const raw = fs.readFileSync(dbFile, 'utf8');
  const data = JSON.parse(raw);

  if (!data.counters) {
    data.counters = emptyData().counters;
  }
  return data;
}

function write(data) {
  ensureFile();
  fs.writeFileSync(dbFile, JSON.stringify(data, null, 2), 'utf8');
}

function nextId(data, collection) {
  const current = data.counters[collection] || 0;
  data.counters[collection] = current + 1;
  return data.counters[collection];
}

module.exports = { read, write, nextId, dbFile };
