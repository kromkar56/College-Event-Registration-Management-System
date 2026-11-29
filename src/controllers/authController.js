const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { read, write, nextId } = require('../db');
const config = require('../config');
const ApiError = require('../utils/errors');
const { cleanString, isEmail } = require('../utils/validators');

// Admin accounts are not created through the public endpoint, only seeded.
const SIGNUP_ROLES = ['student', 'organizer'];

function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

function signToken(user) {
  return jwt.sign({ sub: String(user.id), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn
  });
}

function register(req, res) {
  const name = cleanString(req.body.name);
  const email = cleanString(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const role = cleanString(req.body.role) || 'student';

  const errors = {};
  if (name.length < 2 || name.length > 60) {
    errors.name = 'Name must be between 2 and 60 characters';
  }
  if (!isEmail(email)) {
    errors.email = 'Enter a valid email address';
  }
  if (password.length < 6) {
    errors.password = 'Password must be at least 6 characters long';
  }
  if (!SIGNUP_ROLES.includes(role)) {
    errors.role = `Role must be one of: ${SIGNUP_ROLES.join(', ')}`;
  }
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Please check the submitted details', errors);
  }

  const db = read();
  if (db.users.some((user) => user.email === email)) {
    throw ApiError.conflict('An account with this email already exists');
  }

  const user = {
    id: nextId(db, 'users'),
    name,
    email,
    role,
    passwordHash: bcrypt.hashSync(password, config.bcryptRounds),
    createdAt: new Date().toISOString()
  };

  db.users.push(user);
  write(db);

  res.status(201).json({
    message: 'Account created successfully',
    token: signToken(user),
    user: publicUser(user)
  });
}

function login(req, res) {
  const email = cleanString(req.body.email).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    throw ApiError.badRequest('Email and password are required');
  }

  const db = read();
  const user = db.users.find((item) => item.email === email);

  // Same message for unknown email and wrong password so accounts can't be probed.
  if (!user || !bcrypt.compareSync(password, user.passwordHash)) {
    throw ApiError.unauthorized('Incorrect email or password');
  }

  res.json({
    message: 'Logged in successfully',
    token: signToken(user),
    user: publicUser(user)
  });
}

function me(req, res) {
  res.json({ user: publicUser(req.user) });
}

module.exports = { register, login, me, publicUser };
