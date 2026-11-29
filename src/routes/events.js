const express = require('express');
const {
  createEvent,
  listEvents,
  getEvent,
  updateEvent,
  cancelEvent
} = require('../controllers/eventController');
const {
  registerForEvent,
  listEventRegistrations
} = require('../controllers/registrationController');
const { authenticate, allow } = require('../middleware/auth');

const router = express.Router();

router.get('/', listEvents);
router.get('/:id', getEvent);

router.post('/', authenticate, allow('organizer', 'admin'), createEvent);
router.put('/:id', authenticate, allow('organizer', 'admin'), updateEvent);
router.patch('/:id/cancel', authenticate, allow('organizer', 'admin'), cancelEvent);
// DELETE is kept as a shortcut for cancelling an event.
router.delete('/:id', authenticate, allow('organizer', 'admin'), cancelEvent);

router.post('/:id/register', authenticate, allow('student'), registerForEvent);
router.get('/:id/registrations', authenticate, allow('organizer', 'admin'), listEventRegistrations);

module.exports = router;
