import { EventEmitter } from 'node:events';

const hub = new EventEmitter();
hub.setMaxListeners(500);

export function emitAppointmentEvent(orgId, event) {
  if (!orgId) return;
  hub.emit(`org:${orgId}`, {
    type: 'appointment',
    ts: Date.now(),
    ...event,
  });
}

export function subscribeOrgEvents(orgId, listener) {
  if (!orgId) return () => {};
  const channel = `org:${orgId}`;
  hub.on(channel, listener);
  return () => hub.off(channel, listener);
}
