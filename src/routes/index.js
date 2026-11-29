const express = require('express');

const authRoutes = require('./auth');
const eventRoutes = require('./events');
const registrationRoutes = require('./registrations');
const organizerRoutes = require('./organizer');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/events', eventRoutes);
router.use('/registrations', registrationRoutes);
router.use('/organizer', organizerRoutes);

module.exports = router;
