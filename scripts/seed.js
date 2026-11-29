// Fills data/db.json with demo accounts and events.
// Running it again replaces the existing data.
const bcrypt = require('bcryptjs');
const { write, nextId } = require('../src/db');
const config = require('../src/config');

const passwordHash = bcrypt.hashSync('Password123', config.bcryptRounds);

const db = {
  users: [],
  events: [],
  registrations: [],
  counters: { users: 0, events: 0, registrations: 0 }
};

function addUser(name, email, role) {
  const user = {
    id: nextId(db, 'users'),
    name,
    email,
    role,
    passwordHash,
    createdAt: new Date().toISOString()
  };
  db.users.push(user);
  return user;
}

function daysFromNow(days, hour) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);
  return date.toISOString();
}

function addEvent(organizer, details) {
  const now = new Date().toISOString();
  const event = {
    id: nextId(db, 'events'),
    ...details,
    createdBy: organizer.id,
    status: 'active',
    createdAt: now,
    updatedAt: now
  };
  db.events.push(event);
  return event;
}

function addRegistration(event, student, daysAgo) {
  const when = new Date();
  when.setDate(when.getDate() - daysAgo);

  db.registrations.push({
    id: nextId(db, 'registrations'),
    eventId: event.id,
    studentId: student.id,
    status: 'confirmed',
    registeredAt: when.toISOString(),
    cancelledAt: null
  });
}

const admin = addUser('Dr. Meera Joshi', 'admin@college.edu', 'admin');
const organizer = addUser('Rahul Deshmukh', 'organizer@college.edu', 'organizer');
const student = addUser('Omkar Patil', 'student@college.edu', 'student');
const secondStudent = addUser('Sneha Kulkarni', 'sneha@college.edu', 'student');

const hackathon = addEvent(organizer, {
  title: 'Code Sprint Hackathon',
  description: 'A 24 hour coding marathon where teams build solutions for campus problems.',
  category: 'Technical',
  venue: 'Computer Science Lab, Block C',
  date: daysFromNow(14, 9),
  registrationDeadline: daysFromNow(10, 18),
  capacity: 50
});

const culturalNight = addEvent(organizer, {
  title: 'Annual Cultural Night',
  description: 'Music, dance and drama performances by students from every department.',
  category: 'Cultural',
  venue: 'Open Air Auditorium',
  date: daysFromNow(6, 18),
  registrationDeadline: daysFromNow(4, 18),
  capacity: 2
});

addEvent(organizer, {
  title: 'Robotics Workshop',
  description: 'Hands-on workshop on building and programming a line following robot.',
  category: 'Technical',
  venue: 'Electronics Lab, Block B',
  date: daysFromNow(25, 10),
  registrationDeadline: daysFromNow(20, 17),
  capacity: 30
});

addEvent(admin, {
  title: 'Freshers Orientation',
  description: 'Introduction session for first year students with the faculty and clubs.',
  category: 'Orientation',
  venue: 'Main Seminar Hall',
  date: daysFromNow(-30, 10),
  registrationDeadline: daysFromNow(-34, 10),
  capacity: 200
});

addRegistration(hackathon, student, 2);
addRegistration(culturalNight, student, 3);
addRegistration(culturalNight, secondStudent, 1);

write(db);

console.log('Demo data created in data/db.json');
console.log('');
console.log('Accounts (password for all: Password123)');
console.log(`  admin      ${admin.email}`);
console.log(`  organizer  ${organizer.email}`);
console.log(`  student    ${student.email}`);
console.log(`  student    ${secondStudent.email}`);
console.log('');
console.log('Note: "Annual Cultural Night" is full on purpose, to test the capacity check.');
