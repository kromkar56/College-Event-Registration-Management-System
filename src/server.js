const app = require('./app');
const config = require('./config');

app.listen(config.port, config.host, () => {
  console.log(`College Event & Registration Management System`);
  console.log(`API listening on http://${config.host}:${config.port}`);
});
