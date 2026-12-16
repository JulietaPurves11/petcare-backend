"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatClinicDateTime = exports.getClinicDayBounds = exports.parseAppointmentDateTime = exports.clinicDateTimeToDate = exports.getClinicDateTimeParts = exports.CLINIC_TIME_ZONE = void 0;
exports.CLINIC_TIME_ZONE = 'America/Argentina/Buenos_Aires';
const clinicDateTimeFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: exports.CLINIC_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
});
const getClinicDateTimeParts = (date) => {
    const parts = clinicDateTimeFormatter.formatToParts(date);
    const value = (type) => Number(parts.find((part) => part.type === type)?.value);
    return {
        year: value('year'),
        month: value('month'),
        day: value('day'),
        hour: value('hour'),
        minute: value('minute'),
        second: value('second'),
    };
};
exports.getClinicDateTimeParts = getClinicDateTimeParts;
const parseDateOnly = (date) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!match)
        throw new Error('La fecha solicitada no es válida.');
    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day) {
        throw new Error('La fecha solicitada no es válida.');
    }
    return { year, month, day };
};
const clinicDateTimeToDate = (date, hour, minute, second = 0) => {
    const { year, month, day } = parseDateOnly(date);
    if (!Number.isInteger(hour) ||
        hour < 0 ||
        hour > 23 ||
        !Number.isInteger(minute) ||
        minute < 0 ||
        minute > 59 ||
        !Number.isInteger(second) ||
        second < 0 ||
        second > 59) {
        throw new Error('La hora solicitada no es válida.');
    }
    const wantedAsUtc = Date.UTC(year, month - 1, day, hour, minute, second);
    let timestamp = wantedAsUtc;
    for (let attempt = 0; attempt < 4; attempt += 1) {
        const observed = (0, exports.getClinicDateTimeParts)(new Date(timestamp));
        const observedAsUtc = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute, observed.second);
        const difference = wantedAsUtc - observedAsUtc;
        if (difference === 0)
            return new Date(timestamp);
        timestamp += difference;
    }
    throw new Error('No se pudo interpretar la hora local de la clínica.');
};
exports.clinicDateTimeToDate = clinicDateTimeToDate;
const parseAppointmentDateTime = (value) => {
    const explicitOffset = /(?:Z|[+-]\d{2}:\d{2})$/i.test(value);
    if (explicitOffset) {
        const parsed = new Date(value);
        if (Number.isNaN(parsed.getTime())) {
            throw new Error('La fecha y hora del turno no son válidas.');
        }
        return parsed;
    }
    const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
    if (!match)
        throw new Error('La fecha y hora del turno no son válidas.');
    try {
        return (0, exports.clinicDateTimeToDate)(match[1], Number(match[2]), Number(match[3]), Number(match[4] || 0));
    }
    catch {
        throw new Error('La fecha y hora del turno no son válidas.');
    }
};
exports.parseAppointmentDateTime = parseAppointmentDateTime;
const getClinicDayBounds = (date) => {
    const { year, month, day } = parseDateOnly(date);
    const dayStart = (0, exports.clinicDateTimeToDate)(date, 0, 0);
    const nextDay = new Date(Date.UTC(year, month - 1, day + 1));
    const nextDate = [
        nextDay.getUTCFullYear(),
        String(nextDay.getUTCMonth() + 1).padStart(2, '0'),
        String(nextDay.getUTCDate()).padStart(2, '0'),
    ].join('-');
    return {
        dayStart,
        dayEnd: (0, exports.clinicDateTimeToDate)(nextDate, 0, 0),
    };
};
exports.getClinicDayBounds = getClinicDayBounds;
const formatClinicDateTime = (date) => {
    const parts = (0, exports.getClinicDateTimeParts)(date);
    const offsetMinutes = (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) -
        Math.floor(date.getTime() / 1000) * 1000) /
        60_000;
    const sign = offsetMinutes >= 0 ? '+' : '-';
    const absoluteOffset = Math.abs(offsetMinutes);
    const offsetHours = String(Math.floor(absoluteOffset / 60)).padStart(2, '0');
    const offsetRemainder = String(absoluteOffset % 60).padStart(2, '0');
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}:${String(parts.second).padStart(2, '0')}${sign}${offsetHours}:${offsetRemainder}`;
};
exports.formatClinicDateTime = formatClinicDateTime;
