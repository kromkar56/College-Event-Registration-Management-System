const { read } = require('../db');
const {
  confirmedCount,
  registrationProblem,
  presentEvent
} = require('../utils/events');

// Organizers see their own events, admins see everything.
function dashboard(req, res) {
  const db = read();
  const now = Date.now();

  const events =
    req.user.role === 'admin'
      ? db.events.slice()
      : db.events.filter((event) => event.createdBy === req.user.id);

  const rows = events.map((event) => {
    const registered = confirmedCount(db, event.id);
    const cancelled = db.registrations.filter(
      (registration) => registration.eventId === event.id && registration.status === 'cancelled'
    ).length;

    return {
      id: event.id,
      title: event.title,
      category: event.category,
      venue: event.venue,
      date: event.date,
      registrationDeadline: event.registrationDeadline,
      status: event.status,
      capacity: event.capacity,
      registered,
      cancelledRegistrations: cancelled,
      seatsLeft: Math.max(event.capacity - registered, 0),
      isFull: registered >= event.capacity,
      registrationOpen: registrationProblem(event) === null,
      isUpcoming: new Date(event.date).getTime() > now
    };
  });

  rows.sort((a, b) => new Date(a.date) - new Date(b.date));

  const totals = {
    events: rows.length,
    activeEvents: rows.filter((row) => row.status === 'active').length,
    upcomingEvents: rows.filter((row) => row.isUpcoming && row.status === 'active').length,
    registrations: rows.reduce((sum, row) => sum + row.registered, 0),
    seatsAvailable: rows
      .filter((row) => row.status === 'active')
      .reduce((sum, row) => sum + row.seatsLeft, 0)
  };

  res.json({
    organizer: { id: req.user.id, name: req.user.name, role: req.user.role },
    totals,
    events: rows
  });
}

// Full event list with registration stats for the organizer panel.
function myEvents(req, res) {
  const db = read();
  const events =
    req.user.role === 'admin'
      ? db.events
      : db.events.filter((event) => event.createdBy === req.user.id);

  res.json({
    total: events.length,
    events: events
      .slice()
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .map((event) => presentEvent(db, event))
  });
}

module.exports = { dashboard, myEvents };
