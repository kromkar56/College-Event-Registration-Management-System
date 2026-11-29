require('dotenv').config();

const port = Number(process.env.PORT) || 4000;

module.exports = {
  port,
  host: process.env.HOST || '127.0.0.1',
  jwtSecret: process.env.JWT_SECRET || 'college_events_dev_secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  bcryptRounds: 10
};
