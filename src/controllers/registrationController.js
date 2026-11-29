const { read, write, nextId } = require('../db');
const ApiError = require('../utils/errors');
const { parseId, toPositiveInt, cleanString } = require('../utils/validators');
const {
  findEvent,
  confirmedCount,
  canManageEvent,
  registrationProblem,
  presentEvent,
  presentRegistration
} = require('../utils/events');

function registerForEvent(req, res) {
  const db = read();
  const eventId = parseId(req.params.id);
  if (!eventId) {
    throw ApiError.badRequest('Invalid event id');
  }

  const event = findEvent(db, eventId);
  if (!event) {
    throw ApiError.notFound(`No event found with id ${eventId}`);
  }

  const problem = registrationProblem(event);
  if (problem) {
    throw ApiError.badRequest(problem);
  }

  const existing = db.registrations.find(
    (registration) => registration.eventId === event.id && registration.studentId === req.user.id
  );

  if (existing && existing.status === 'confirmed') {
    throw ApiError.conflict('You are already registered for this event');
  }

  if (confirmedCount(db, event.id) >= event.capacity) {
    throw ApiError.conflict('This event is full, no seats are left');
  }

  const now = new Date().toISOString();
  let registration;

  if (existing) {
    // A student who cancelled earlier can book the seat again.
    existing.status = 'confirmed';
    existing.registeredAt = now;
    existing.cancelledAt = null;
    registration = existing;
  } else {
    registration = {
      id: nextId(db, 'registrations'),
      eventId: event.id,
      studentId: req.user.id,
      status: 'confirmed',
      registeredAt: now,
      cancelledAt: null
    };
    db.registrations.push(registration);
  }

  write(db);

  res.status(201).json({
    message: `You are registered for ${event.title}`,
    registration: presentRegistration(db, registration),
    event: presentEvent(db, event)
  });
}

function myRegistrations(req, res) {
  const db = read();
  const status = cleanString(req.query.status);

  if (status && !['confirmed', 'cancelled'].includes(status)) {
    throw ApiError.badRequest("status must be 'confirmed' or 'cancelled'");
  }

  const registrations = db.registrations
    .filter((registration) => registration.studentId === req.user.id)
    .filter((registration) => (status ? registration.status === status : true))
    .sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt))
    .map((registration) => presentRegistration(db, registration));

  res.json({ total: registrations.length, registrations });
}

function listEventRegistrations(req, res) {
  const db = read();
  const eventId = parseId(req.params.id);
  if (!eventId) {
    throw ApiError.badRequest('Invalid event id');
  }

  const event = findEvent(db, eventId);
  if (!event) {
    throw ApiError.notFound(`No event found with id ${eventId}`);
  }
  if (!canManageEvent(req.user, event)) {
    throw ApiError.forbidden('Only the organizer of this event can view its attendees');
  }

  const search = cleanString(req.query.search).toLowerCase();
  const status = cleanString(req.query.status) || 'confirmed';

  if (!['confirmed', 'cancelled', 'all'].includes(status)) {
    throw ApiError.badRequest("status must be 'confirmed', 'cancelled' or 'all'");
  }

  let rows = db.registrations.filter((registration) => registration.eventId === event.id);
  if (status !== 'all') {
    rows = rows.filter((registration) => registration.status === status);
  }

  if (search) {
    rows = rows.filter((registration) => {
      const student = db.users.find((user) => user.id === registration.studentId);
      if (!student) {
        return false;
      }
      return (
        student.name.toLowerCase().includes(search) ||
        student.email.toLowerCase().includes(search)
      );
    });
  }

  rows.sort((a, b) => new Date(b.registeredAt) - new Date(a.registeredAt));

  const page = toPositiveInt(req.query.page) || 1;
  const limit = Math.min(toPositiveInt(req.query.limit) || 50, 200);
  const total = rows.length;
  const start = (page - 1) * limit;

  const registered = confirmedCount(db, event.id);
  const cancelled = db.registrations.filter(
    (registration) => registration.eventId === event.id && registration.status === 'cancelled'
  ).length;

  res.json({
    event: { id: event.id, title: event.title, capacity: event.capacity },
    summary: {
      registered,
      cancelled,
      seatsLeft: Math.max(event.capacity - registered, 0),
      registrationOpen: registrationProblem(event) === null
    },
    total,
    page,
    limit,
    pages: Math.ceil(total / limit) || 1,
    registrations: rows.slice(start, start + limit).map((row) => presentRegistration(db, row))
  });
}

function cancelRegistration(req, res) {
  const db = read();
  const id = parseId(req.params.id);
  if (!id) {
    throw ApiError.badRequest('Invalid registration id');
  }

  const registration = db.registrations.find((item) => item.id === id);
  if (!registration) {
    throw ApiError.notFound(`No registration found with id ${id}`);
  }

  const event = findEvent(db, registration.eventId);
  const ownsRegistration = registration.studentId === req.user.id;
  const managesEvent = event ? canManageEvent(req.user, event) : false;

  if (!ownsRegistration && !managesEvent) {
    throw ApiError.forbidden('You can only cancel your own registrations');
  }
  if (registration.status === 'cancelled') {
    throw ApiError.badRequest('This registration is already cancelled');
  }
  if (event && Date.now() > new Date(event.date).getTime()) {
    throw ApiError.badRequest('Registrations cannot be cancelled after the event has started');
  }

  registration.status = 'cancelled';
  registration.cancelledAt = new Date().toISOString();
  write(db);

  res.json({
    message: 'Registration cancelled',
    registration: presentRegistration(db, registration)
  });
}

module.exports = { registerForEvent, myRegistrations, listEventRegistrations, cancelRegistration };
