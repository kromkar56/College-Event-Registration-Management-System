// Helpers shared by the event and registration controllers.

function findEvent(db, id) {
  return db.events.find((event) => event.id === id) || null;
}

function confirmedCount(db, eventId) {
  return db.registrations.filter(
    (registration) => registration.eventId === eventId && registration.status === 'confirmed'
  ).length;
}

function canManageEvent(user, event) {
  if (!user || !event) {
    return false;
  }
  return user.role === 'admin' || event.createdBy === user.id;
}

// Returns a human readable reason when registration is not possible,
// or null when the event is currently accepting registrations.
function registrationProblem(event, now) {
  const time = now || Date.now();

  if (event.status === 'cancelled') {
    return 'This event has been cancelled';
  }
  if (time > new Date(event.registrationDeadline).getTime()) {
    return 'Registration for this event has closed';
  }
  if (time > new Date(event.date).getTime()) {
    return 'This event has already started';
  }
  return null;
}

function presentEvent(db, event, now) {
  const time = now || Date.now();
  const registered = confirmedCount(db, event.id);
  const problem = registrationProblem(event, time);
  const organizer = db.users.find((user) => user.id === event.createdBy);

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    category: event.category,
    venue: event.venue,
    date: event.date,
    registrationDeadline: event.registrationDeadline,
    capacity: event.capacity,
    status: event.status,
    registered,
    seatsLeft: Math.max(event.capacity - registered, 0),
    isFull: registered >= event.capacity,
    isUpcoming: new Date(event.date).getTime() > time,
    registrationOpen: problem === null,
    registrationNote: problem,
    organizer: organizer ? { id: organizer.id, name: organizer.name } : null,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt
  };
}

function presentRegistration(db, registration) {
  const event = findEvent(db, registration.eventId);
  const student = db.users.find((user) => user.id === registration.studentId);

  return {
    id: registration.id,
    status: registration.status,
    registeredAt: registration.registeredAt,
    cancelledAt: registration.cancelledAt,
    event: event
      ? {
          id: event.id,
          title: event.title,
          category: event.category,
          venue: event.venue,
          date: event.date,
          status: event.status
        }
      : null,
    student: student ? { id: student.id, name: student.name, email: student.email } : null
  };
}

module.exports = {
  findEvent,
  confirmedCount,
  canManageEvent,
  registrationProblem,
  presentEvent,
  presentRegistration
};
