const { read, write, nextId } = require('../db');
const ApiError = require('../utils/errors');
const { cleanString, parseDate, isDateOnly, toPositiveInt, parseId } = require('../utils/validators');
const {
  findEvent,
  confirmedCount,
  canManageEvent,
  presentEvent
} = require('../utils/events');

const MAX_CAPACITY = 1000;

// Builds the event fields from the request body.
// On create every field is required, on update only what was sent is changed.
function readEventInput(body, existing) {
  const errors = {};
  const values = {};
  const isNew = !existing;
  const sent = (field) => body[field] !== undefined;

  if (isNew || sent('title')) {
    const title = cleanString(body.title);
    if (title.length < 3) {
      errors.title = 'Title is required and must be at least 3 characters';
    } else if (title.length > 120) {
      errors.title = 'Title must be 120 characters or less';
    } else {
      values.title = title;
    }
  }

  if (isNew || sent('description')) {
    const description = cleanString(body.description);
    if (description.length < 10) {
      errors.description = 'Description is required and must be at least 10 characters';
    } else {
      values.description = description;
    }
  }

  if (isNew || sent('venue')) {
    const venue = cleanString(body.venue);
    if (venue.length < 3) {
      errors.venue = 'Venue is required';
    } else {
      values.venue = venue;
    }
  }

  if (isNew || sent('category')) {
    const category = cleanString(body.category);
    if (category.length > 40) {
      errors.category = 'Category must be 40 characters or less';
    } else {
      values.category = category || 'General';
    }
  }

  if (isNew || sent('date')) {
    const date = parseDate(body.date);
    if (!date) {
      errors.date = 'A valid event date is required, e.g. 2026-04-18T10:00:00Z';
    } else {
      values.date = date.toISOString();
    }
  }

  if (isNew || sent('registrationDeadline')) {
    const deadline = parseDate(body.registrationDeadline);
    if (!deadline) {
      errors.registrationDeadline = 'A valid registration deadline is required';
    } else {
      values.registrationDeadline = deadline.toISOString();
    }
  }

  if (isNew || sent('capacity')) {
    const capacity = toPositiveInt(body.capacity);
    if (!capacity) {
      errors.capacity = 'Capacity must be a whole number greater than 0';
    } else if (capacity > MAX_CAPACITY) {
      errors.capacity = `Capacity cannot be more than ${MAX_CAPACITY}`;
    } else {
      values.capacity = capacity;
    }
  }

  const date = values.date || (existing && existing.date);
  const deadline = values.registrationDeadline || (existing && existing.registrationDeadline);
  if (!errors.date && !errors.registrationDeadline && date && deadline) {
    if (new Date(deadline) >= new Date(date)) {
      errors.registrationDeadline = 'Registration deadline must be before the event date';
    }
  }

  return { values, errors };
}

function getEventOr404(db, rawId) {
  const id = parseId(rawId);
  if (!id) {
    throw ApiError.badRequest('Invalid event id');
  }

  const event = findEvent(db, id);
  if (!event) {
    throw ApiError.notFound(`No event found with id ${id}`);
  }
  return event;
}

function createEvent(req, res) {
  const { values, errors } = readEventInput(req.body);
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Invalid event details', errors);
  }

  const db = read();
  const now = new Date().toISOString();
  const event = {
    id: nextId(db, 'events'),
    ...values,
    createdBy: req.user.id,
    status: 'active',
    createdAt: now,
    updatedAt: now
  };

  db.events.push(event);
  write(db);

  res.status(201).json({ message: 'Event created', event: presentEvent(db, event) });
}

function listEvents(req, res) {
  const db = read();
  const { search, category, date } = req.query;
  const status = cleanString(req.query.status) || 'upcoming';
  const now = Date.now();

  if (!['upcoming', 'past', 'cancelled', 'all'].includes(status)) {
    throw ApiError.badRequest("status must be 'upcoming', 'past', 'cancelled' or 'all'");
  }
  if (date && !isDateOnly(date)) {
    throw ApiError.badRequest('date filter should use the YYYY-MM-DD format');
  }

  let events = db.events.slice();

  if (status === 'upcoming') {
    events = events.filter(
      (event) => event.status === 'active' && new Date(event.date).getTime() > now
    );
  } else if (status === 'past') {
    events = events.filter(
      (event) => event.status !== 'cancelled' && new Date(event.date).getTime() <= now
    );
  } else if (status === 'cancelled') {
    events = events.filter((event) => event.status === 'cancelled');
  }

  if (search) {
    const term = String(search).toLowerCase();
    events = events.filter(
      (event) =>
        event.title.toLowerCase().includes(term) ||
        event.category.toLowerCase().includes(term)
    );
  }

  if (category) {
    events = events.filter(
      (event) => event.category.toLowerCase() === String(category).toLowerCase()
    );
  }

  if (date) {
    events = events.filter((event) => event.date.slice(0, 10) === date);
  }

  const ascending = status !== 'past';
  events.sort((a, b) =>
    ascending ? new Date(a.date) - new Date(b.date) : new Date(b.date) - new Date(a.date)
  );

  const page = toPositiveInt(req.query.page) || 1;
  const limit = Math.min(toPositiveInt(req.query.limit) || 20, 100);
  const total = events.length;
  const start = (page - 1) * limit;

  res.json({
    total,
    page,
    limit,
    pages: Math.ceil(total / limit) || 1,
    events: events.slice(start, start + limit).map((event) => presentEvent(db, event, now))
  });
}

function getEvent(req, res) {
  const db = read();
  const event = getEventOr404(db, req.params.id);
  res.json({ event: presentEvent(db, event) });
}

function updateEvent(req, res) {
  const db = read();
  const event = getEventOr404(db, req.params.id);

  if (!canManageEvent(req.user, event)) {
    throw ApiError.forbidden('You can only update events that you created');
  }
  if (event.status === 'cancelled') {
    throw ApiError.badRequest('A cancelled event cannot be updated');
  }

  const { values, errors } = readEventInput(req.body, event);

  const registered = confirmedCount(db, event.id);
  if (values.capacity && values.capacity < registered) {
    errors.capacity = `Capacity cannot be lower than the ${registered} seats already booked`;
  }
  if (Object.keys(errors).length > 0) {
    throw ApiError.badRequest('Invalid event details', errors);
  }

  Object.assign(event, values, { updatedAt: new Date().toISOString() });
  write(db);

  res.json({ message: 'Event updated', event: presentEvent(db, event) });
}

function cancelEvent(req, res) {
  const db = read();
  const event = getEventOr404(db, req.params.id);

  if (!canManageEvent(req.user, event)) {
    throw ApiError.forbidden('You can only cancel events that you created');
  }
  if (event.status === 'cancelled') {
    throw ApiError.badRequest('This event is already cancelled');
  }

  const now = new Date().toISOString();
  event.status = 'cancelled';
  event.updatedAt = now;

  db.registrations.forEach((registration) => {
    if (registration.eventId === event.id && registration.status === 'confirmed') {
      registration.status = 'cancelled';
      registration.cancelledAt = now;
    }
  });

  write(db);
  res.json({ message: 'Event cancelled', event: presentEvent(db, event) });
}

module.exports = {
  MAX_CAPACITY,
  readEventInput,
  getEventOr404,
  createEvent,
  listEvents,
  getEvent,
  updateEvent,
  cancelEvent
};
