export const roomTypes = ['STANDARD', 'DELUXE', 'SUITE'] as const;
export type RoomType = typeof roomTypes[number];
export type Status = 'Expected' | 'Checked in' | 'Priority';
export type Stay = {
  id: string;
  name: string;
  roomType: RoomType;
  room: string;
  time: string;
  status: Status;
  arrival: string;
  departure: string;
};
export type Offer = { roomType: RoomType; available: number; total: number; currency: string };
export const roomLabel: Record<RoomType, string> = { STANDARD: 'Classic King', DELUXE: 'Deluxe King', SUITE: 'Linden Suite' };
const propertyId = import.meta.env.VITE_HOTEL_PROPERTY_ID || '00000000-0000-4000-8000-000000000001';
const path = '/v1/properties/' + encodeURIComponent(propertyId);

export function localDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

export function dateLabel(date: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    .format(new Date(date + 'T12:00:00'));
}

export function money(total: number, currency: string) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(total);
}

const rates: Record<RoomType, number> = { STANDARD: 139, DELUXE: 189, SUITE: 299 };
export function demoOffers(arrival: string, departure: string): Offer[] {
  const nights = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
  const bookings = readDemoStays().filter(stay => !examples.some(example => example.id === stay.id));
  return roomTypes.map((roomType, i) => {
    let available = [38, 14, 1][i];
    for (let day = Date.parse(arrival); day < Date.parse(departure); day += 86400000) {
      const date = new Date(day).toISOString().slice(0, 10);
      const used = bookings.filter(stay => stay.roomType === roomType && stay.arrival <= date && stay.departure > date).length;
      available = Math.min(available, [38, 14, 1][i] - used);
    }
    return { roomType, available, total: rates[roomType] * nights, currency: 'USD' };
  }).filter(offer => offer.available > 0);
}

export const examples: Stay[] = [
  ['LH-1028', 'Olivia Bennett', 'DELUXE', '412', '2:00 PM', 'Expected'],
  ['LH-1029', 'James Mitchell', 'STANDARD', '208', '2:30 PM', 'Checked in'],
  ['LH-1030', 'Sofia Laurent', 'SUITE', '601', '3:00 PM', 'Priority'],
  ['LH-1031', 'Noah Williams', 'DELUXE', '318', '3:30 PM', 'Expected'],
  ['LH-1032', 'Amara Okafor', 'STANDARD', '225', '4:15 PM', 'Expected'],
].map(([id, name, roomType, room, time, status]) => ({
  id, name, roomType: roomType as RoomType, room, time, status: status as Status,
  arrival: localDate(), departure: localDate(2),
}));

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...options, signal: options?.signal ?? AbortSignal.timeout(8000) });
  if (!response.ok) {
    if (response.status === 409) throw new Error('That room is no longer available, or the booking reference was already used.');
    throw new Error('The hotel service could not complete this request. Check that both backend services are running and try again.');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('The hotel service is unavailable. Start the frontend with the local API proxy.');
  }
  return response.json();
}

export async function loadArrivals(date: string, signal: AbortSignal): Promise<Stay[]> {
  const result = await request<{ reservationId: string; roomType: RoomType; arrival: string; departure: string }[]>(
    '/api/arrivals' + path + '/arrivals?' + new URLSearchParams({ date }), { signal },
  );
  return result.map(r => ({
    id: r.reservationId, name: 'Reservation ' + r.reservationId.slice(0, 8).toUpperCase(),
    roomType: r.roomType, room: 'Unassigned', time: '—', status: 'Expected',
    arrival: r.arrival, departure: r.departure,
  }));
}

export function availability(arrival: string, departure: string, signal: AbortSignal) {
  return request<Offer[]>('/api/reservations' + path + '/availability?' + new URLSearchParams({ arrival, departure }), { signal });
}

type ReservationInput = { roomType: RoomType; arrival: string; departure: string; guestId: string };
export function reserve(input: ReservationInput, key: string) {
  return request<{ id: string; total: number; currency: string }>('/api/reservations' + path + '/reservations', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(input),
  });
}

export function readDemoStays(): Stay[] {
  try {
    const data = localStorage.getItem('linden-demo-stays');
    if (data) {
      const saved = JSON.parse(data) as Stay[];
      if (Array.isArray(saved)) {
        const overrides = new Map(saved.map(stay => [stay.id, stay]));
        return [...examples.map(stay => ({ ...stay, status: overrides.get(stay.id)?.status ?? stay.status })),
          ...saved.filter(stay => !examples.some(example => example.id === stay.id))];
      }
    }
  } catch { /* The dashboard can run with browser storage disabled. */ }
  return examples;
}
