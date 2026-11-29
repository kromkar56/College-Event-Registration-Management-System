const app = require('./app');
const config = require('./config');

const PORT = process.env.PORT || config.port || 4000;
const HOST = '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log('College Event & Registration Management System');
  console.log(`API listening on http://${HOST}:${PORT}`);
});