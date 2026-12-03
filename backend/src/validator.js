/** Periksa aturan bentrok keras pada satu hasil penjadwalan. */
export function validateSchedule({
  entries,
  assignments,
  rooms,
  lecturersByAssignment = {},
  lecturerUnavailability = [],
  classTimeConstraints = [],
  buildingsByRoom = {},
  timeSlots = [],
}) {
  const errors = [];
  const assignmentById = new Map(assignments.map(assignment => [String(assignment.id), assignment]));
  const roomById = new Map(rooms.map(room => [String(room.id), room]));
  const entriesByDayAndSlot = new Map();
  const timeslotByDayAndNumber = new Map(timeSlots.map(slot => [`${slot.day_of_week}:${slot.slot_number}`, slot]));

  function addError(code, entry, message, details = {}) {
    errors.push({ code, entryId: entry?.id ?? null, message, details });
  }

  for (const entry of entries) {
    const assignment = assignmentById.get(String(entry.teaching_assignment_id));
    const room = roomById.get(String(entry.room_id));
    if (!assignment) {
      addError('UNKNOWN_ASSIGNMENT', entry, 'Kegiatan kuliah tidak ditemukan.');
      continue;
    }
    if (!room) {
      addError('UNKNOWN_ROOM', entry, 'Ruangan tidak ditemukan.');
      continue;
    }

    const startSlot = Number(entry.start_slot);
    const duration = Number(entry.duration_slots ?? assignment.duration_slots);
    const endSlot = startSlot + duration - 1;
    const daySlots = timeSlots.filter(slot => Number(slot.day_of_week) === Number(entry.day_of_week));
    const maxSlots = daySlots.length
      ? Math.max(...daySlots.map(slot => Number(slot.slot_number)))
      : Number(assignment.max_slots_per_day ?? 12);

    if (startSlot < 1 || duration < 1 || endSlot > maxSlots) {
      addError('HC5_SLOT_OVERFLOW', entry, 'Kegiatan melewati batas slot harian.', {
        start: startSlot, duration, max: maxSlots,
      });
    }
    if (timeSlots.length) {
      const unavailableSlots = [];
      for (let slotNumber = startSlot; slotNumber <= endSlot; slotNumber += 1) {
        const slot = timeslotByDayAndNumber.get(`${entry.day_of_week}:${slotNumber}`);
        if (!slot || !slot.teaching) unavailableSlots.push(slotNumber);
      }
      if (unavailableSlots.length) {
        addError('HC5_TIMESLOT_UNAVAILABLE', entry, 'Kegiatan memakai timeslot yang tidak tersedia untuk mengajar.', { slots: unavailableSlots });
      }
    }
    if (Number(room.capacity) < Number(assignment.student_count)) {
      addError('HC7_ROOM_CAPACITY', entry, 'Kapasitas ruangan tidak mencukupi.', {
        capacity: Number(room.capacity), students: Number(assignment.student_count),
      });
    }

    const requiredRoomType = assignment.course_type;
    const roomTypeMatches = room.room_type === 'COMBINED'
      || room.room_type === requiredRoomType
      || requiredRoomType === 'COMBINED';
    if (!roomTypeMatches) {
      addError('HC4_ROOM_TYPE', entry, 'Tipe ruangan tidak sesuai.', {
        needed: requiredRoomType, actual: room.room_type,
      });
    }

    checkSlotConflicts({
      entry, assignment, startSlot, endSlot, assignmentById,
      entriesByDayAndSlot, lecturersByAssignment, addError,
    });
    checkLecturerAvailability({ entry, assignment, startSlot, endSlot, lecturersByAssignment, lecturerUnavailability, addError });
    checkClassAvailability({ entry, assignment, startSlot, endSlot, classTimeConstraints, addError });
  }

  checkBuildingMobility(entries, assignmentById, buildingsByRoom, addError);
  return { valid: errors.length === 0, fitness: errors.length, errors };
}

function checkSlotConflicts({
  entry, assignment, startSlot, endSlot, assignmentById,
  entriesByDayAndSlot, lecturersByAssignment, addError,
}) {
  for (let slot = startSlot; slot <= endSlot; slot += 1) {
    const key = `${entry.day_of_week}:${slot}`;
    const previousEntries = entriesByDayAndSlot.get(key) || [];

    for (const previousEntry of previousEntries) {
      const previousAssignment = assignmentById.get(String(previousEntry.teaching_assignment_id));
      if (String(previousEntry.room_id) === String(entry.room_id)) {
        addError('HC2_ROOM_CLASH', entry, 'Ruangan bentrok.', { otherEntryId: previousEntry.id, slot });
      }
      if (String(assignment.class_id) === String(previousAssignment?.class_id)) {
        addError('HC3_CLASS_CLASH', entry, 'Kelas memiliki dua kuliah pada waktu yang sama.', { otherEntryId: previousEntry.id, slot });
      }

      const lecturers = lecturersByAssignment[String(assignment.id)] || [];
      const previousLecturers = lecturersByAssignment[String(previousAssignment?.id)] || [];
      const sharedLecturer = lecturers.some(lecturerId => previousLecturers.map(String).includes(String(lecturerId)));
      if (sharedLecturer) {
        addError('HC1_LECTURER_CLASH', entry, 'Dosen mengajar dua kegiatan pada waktu yang sama.', { otherEntryId: previousEntry.id, slot });
      }
    }

    entriesByDayAndSlot.set(key, [...previousEntries, entry]);
  }
}

function checkLecturerAvailability({ entry, assignment, startSlot, endSlot, lecturersByAssignment, lecturerUnavailability, addError }) {
  const lecturerIds = (lecturersByAssignment[String(assignment.id)] || []).map(String);
  for (const unavailable of lecturerUnavailability) {
    const unavailableStart = Number(unavailable.start_slot);
    const unavailableEnd = unavailableStart + Number(unavailable.duration_slots) - 1;
    const sameDay = Number(unavailable.day_of_week) === Number(entry.day_of_week);
    const overlaps = startSlot <= unavailableEnd && unavailableStart <= endSlot;
    if (lecturerIds.includes(String(unavailable.lecturer_id)) && sameDay && overlaps) {
      addError('HC6_LECTURER_UNAVAILABLE', entry, 'Jadwal bertabrakan dengan waktu dosen tidak tersedia.', { unavailabilityId: unavailable.id });
    }
  }
}

function checkClassAvailability({ entry, assignment, startSlot, endSlot, classTimeConstraints, addError }) {
  for (const constraint of classTimeConstraints) {
    const sameClass = String(constraint.class_id) === String(assignment.class_id);
    const sameDay = Number(constraint.day_of_week) === Number(entry.day_of_week);
    const blockedStart = Number(constraint.start_slot);
    const blockedEnd = blockedStart + Number(constraint.duration_slots) - 1;
    if (sameClass && sameDay && startSlot <= blockedEnd && blockedStart <= endSlot) {
      addError('HC9_CLASS_UNAVAILABLE', entry, 'Jadwal berada pada waktu yang diblokir untuk kelas.', { constraintId: constraint.id });
    }
  }
}

function checkBuildingMobility(entries, assignmentById, buildingsByRoom, addError) {
  // HC8: kelas memakai satu gedung dalam satu hari, sesuai aturan baseline dokumen.
  const buildingByClassAndDay = new Map();
  for (const entry of entries) {
    const assignment = assignmentById.get(String(entry.teaching_assignment_id));
    const buildingId = buildingsByRoom[String(entry.room_id)];
    if (!assignment || !buildingId) continue;

    const key = `${assignment.class_id}:${entry.day_of_week}`;
    const previous = buildingByClassAndDay.get(key);
    if (previous && previous.buildingId !== String(buildingId)) {
      addError('HC8_BUILDING_MOBILITY', entry, 'Kelas berpindah gedung pada hari yang sama.', { otherEntryId: previous.entryId });
    } else {
      buildingByClassAndDay.set(key, { buildingId: String(buildingId), entryId: entry.id });
    }
  }
}
