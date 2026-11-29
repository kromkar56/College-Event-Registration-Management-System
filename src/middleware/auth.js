const jwt = require('jsonwebtoken');
const config = require('../config');
const { read } = require('../db');
const ApiError = require('../utils/errors');

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return next(ApiError.unauthorized('Missing or malformed Authorization header'));
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
  } catch (err) {
    return next(ApiError.unauthorized('Invalid or expired token'));
  }

  const db = read();
  const user = db.users.find((item) => item.id === Number(payload.sub));

  if (!user) {
    return next(ApiError.unauthorized('This account no longer exists'));
  }

  req.user = user;
  next();
}

// Usage: allow('admin', 'organizer')
function allow(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!roles.includes(req.user.role)) {
      return next(
        ApiError.forbidden(`This action is only available to: ${roles.join(', ')}`)
      );
    }
    next();
  };
}

module.exports = { authenticate, allow };
