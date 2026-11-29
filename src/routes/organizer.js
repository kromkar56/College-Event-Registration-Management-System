const express = require('express');
const { dashboard, myEvents } = require('../controllers/organizerController');
const { authenticate, allow } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, allow('organizer', 'admin'));

router.get('/dashboard', dashboard);
router.get('/events', myEvents);

module.exports = router;
