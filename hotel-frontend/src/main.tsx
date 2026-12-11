import { StrictMode, useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, BedDouble, CalendarDays, ChevronDown, ChevronRight,
  CircleParking, ClipboardList, DoorOpen, Dumbbell, House, LayoutDashboard, LockKeyhole, Menu,
  Plus, RefreshCw, Search, Sparkles, UtensilsCrossed, Waves, Wine, X,
} from 'lucide-react';
import {
  availability, dateLabel, demoOffers, loadArrivals, localDate, money, readDemoStays, reserve, roomLabel,
} from './hotel';
import type { Offer, RoomType, Stay } from './hotel';
import './styles.css';

type Page = 'Overview' | 'Reservations' | 'Arrivals' | 'Rooms' | 'Hotel services';
const standalone = document.documentElement.hasAttribute('data-standalone');
const navigation = [
  ['Overview', LayoutDashboard], ['Reservations', CalendarDays], ['Arrivals', DoorOpen],
  ['Rooms', BedDouble], ['Hotel services', UtensilsCrossed],
] as const;

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close"><X size={20}/></button></div>
    {children}
  </dialog>;
}

function Booking({ live, onClose, onBooked, initial }: {
  live: boolean; onClose: () => void; onBooked: (stay: Stay, message: string) => void; initial: string;
}) {
  const [arrival, setArrival] = useState(initial < localDate() ? localDate() : initial);
  const [departure, setDeparture] = useState(() => new Date(Date.parse(arrival) + 86400000).toISOString().slice(0, 10));
  const [name, setName] = useState('');
  const [offers, setOffers] = useState<Offer[]>([]);
  const [room, setRoom] = useState<RoomType | ''>('');
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState('');
  const identity = useRef({ guestId: crypto.randomUUID(), key: crypto.randomUUID() });
  const lookup = useRef<AbortController | null>(null);
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; lookup.current?.abort(); }; }, []);
  function updateDates(value: string, field: 'arrival' | 'departure') {
    if (field === 'arrival') {
      setArrival(value);
      if (value && value >= departure) {
        const next = new Date(Date.parse(value) + 86400000);
        setDeparture(next.toISOString().slice(0, 10));
      }
    } else setDeparture(value);
    setOffers([]); setChecked(false); setRoom(''); setError('');
    identity.current = { guestId: crypto.randomUUID(), key: crypto.randomUUID() };
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    const duration = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
    if (!(duration >= 1 && duration <= 30)) { setError('Select a stay of 1 to 30 nights.'); return; }
    setBusy(true); setError('');
    try {
      if (!checked || !room) {
        const controller = new AbortController();
        lookup.current = controller;
        const choices = live ? await availability(arrival, departure, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])) : demoOffers(arrival, departure);
        if (mounted.current) { setOffers(choices); setChecked(true); }
        return;
      }
      if (!live && !name.trim()) { setError('Enter a guest name.'); return; }
      const selected = offers.find(offer => offer.roomType === room);
      if (!selected) return;
      const result = live ? await reserve({ roomType: room, arrival, departure, guestId: identity.current.guestId }, identity.current.key)
        : { id: 'LH-' + crypto.randomUUID().slice(0, 6).toUpperCase(), total: selected.total, currency: selected.currency };
      onBooked({
        id: result.id, name: live ? 'Reservation ' + result.id.slice(0, 8).toUpperCase() : name.trim(), roomType: room,
        room: 'Unassigned', time: '—', status: 'Expected', arrival, departure,
      }, 'Reservation confirmed · ' + money(result.total, result.currency));
    } catch (err) {
      if (mounted.current) setError(err instanceof Error ? err.message : 'Try again.');
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return <Modal title="New reservation" onClose={onClose}>
    <form className="booking" onSubmit={submit}>
      {!live && <label>Guest name<input value={name} maxLength={100} onChange={e => setName(e.target.value)} placeholder="Enter full name" disabled={busy}/></label>}
      {live && <p className="muted">This booking uses a generated guest reference. Guest profile management is pending.</p>}
      <div className="date-fields">
        <label>Check-in<input type="date" min={localDate()} value={arrival} onChange={e => updateDates(e.target.value, 'arrival')} required disabled={busy}/></label>
        <label>Check-out<input type="date" min={arrival} value={departure} onChange={e => updateDates(e.target.value, 'departure')} required disabled={busy}/></label>
      </div>
      {checked && <fieldset className="offers"><legend>Available room types</legend>
        {offers.length === 0 && <p className="muted">No rooms match these dates.</p>}
        {offers.map(o => <label key={o.roomType} className="offer">
          <input type="radio" name="room-type" value={o.roomType} checked={room === o.roomType} onChange={() => {
            setRoom(o.roomType);
            identity.current = { guestId: crypto.randomUUID(), key: crypto.randomUUID() };
          }} disabled={busy}/>
          <span>{roomLabel[o.roomType] ?? o.roomType}<small>{o.available} available</small></span>
          <strong>{money(o.total, o.currency)}</strong>
        </label>)}
      </fieldset>}
      {error && <p role="alert" className="error">{error}</p>}
      <div className="dialog-actions"><button type="button" className="secondary" onClick={onClose} disabled={busy}>Cancel</button>
        <button className="primary" disabled={busy || (checked && !room)}>{busy ? 'Please wait…' : checked ? 'Confirm reservation' : 'Check availability'}</button></div>
    </form>
  </Modal>;
}

const services = [
  { name: 'Restaurant', icon: UtensilsCrossed, detail: 'Dining, table reservations and room service', hours: '7:00 AM–10:00 PM', place: 'Lobby level' },
  { name: 'Bar', icon: Wine, detail: 'Bar service and guest tabs', hours: '4:00 PM–12:00 AM', place: 'Lobby level' },
  { name: 'Swimming pool', icon: Waves, detail: 'Guest access, towels and pool hours', hours: '7:00 AM–9:00 PM', place: 'Level 2' },
  { name: 'Gym', icon: Dumbbell, detail: 'Fitness access and classes', hours: 'Open 24 hours', place: 'Level 2' },
  { name: 'Parking', icon: CircleParking, detail: 'Self-parking, valet and EV charging', hours: 'Open 24 hours', place: 'Main entrance' },
  { name: 'Safe boxes', icon: LockKeyhole, detail: 'In-room safes and front-desk custody', hours: 'Ask the front desk', place: 'Guest rooms and lobby' },
];

function App() {
  const [page, setPage] = useState<Page>('Overview');
  const [mobile, setMobile] = useState(false);
  const [live, setLive] = useState(!standalone && import.meta.env.VITE_HOTEL_MODE === 'live');
  const [date, setDate] = useState(localDate());
  const [demo, setDemo] = useState(readDemoStays);
  const [arrivals, setArrivals] = useState<Stay[]>([]);
  const [recent, setRecent] = useState<Stay[]>([]);
  const [connection, setConnection] = useState({ text: '', loading: false });
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState('');
  const [booking, setBooking] = useState(false);
  const [detail, setDetail] = useState<Stay | null>(null);
  const [toast, setToast] = useState('');
  const [service, setService] = useState<typeof services[number] | null>(null);

  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort('timeout'), 8000);
    setConnection({ text: '', loading: true });
    setArrivals([]);
    loadArrivals(date, controller.signal)
      .then(rows => { if (!controller.signal.aborted) setArrivals(rows); })
      .catch(() => {
        if (!controller.signal.aborted || controller.signal.reason === 'timeout') {
          setConnection({ text: 'Could not reach the Arrivals service. Check your local backend and refresh.', loading: false });
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
        if (!controller.signal.aborted) setConnection(current => ({ ...current, loading: false }));
      });
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [live, date, refresh]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function go(to: Page) { setPage(to); setMobile(false); setQuery(''); }
  function saveDemo(rows: Stay[]) {
    setDemo(rows);
    try { localStorage.setItem('linden-demo-stays', JSON.stringify(rows)); } catch { /* Storage is optional. */ }
  }
  function booked(stay: Stay, message: string) {
    if (live) { setRecent(rows => [stay, ...rows]); setRefresh(current => current + 1); }
    else saveDemo([stay, ...demo]);
    setBooking(false); setDate(stay.arrival); setToast(message); go('Reservations');
  }

  const unique = new Map([...recent.filter(r => r.arrival === date), ...arrivals].map(stay => [stay.id, stay]));
  const rows = live ? [...unique.values()] : demo.filter(stay => stay.arrival === date);
  const filtered = rows.filter(stay => [stay.name, stay.room, stay.id, roomLabel[stay.roomType] ?? stay.roomType]
    .some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  const show = page === 'Overview' ? filtered.slice(0, 4) : filtered;

  return <div className="shell">
    {mobile && <button className="overlay" aria-label="Close navigation" onClick={() => setMobile(false)}/>}
    <aside className={'sidebar' + (mobile ? ' open' : '')}>
      <button className="brand" onClick={() => go('Overview')}><span className="monogram"><House size={22}/></span>
        <span><strong>The Linden House</strong><small>HOTEL OPERATIONS</small></span></button>
      <div className="sidebar-content">
        <p className="nav-caption">WORKSPACE</p>
        <nav aria-label="Main navigation">{navigation.map(([item, Icon]) =>
          <button key={item} onClick={() => go(item)} aria-current={page === item ? 'page' : undefined}>
            <Icon size={19}/><span>{item}</span>{page === item && <ChevronRight size={15}/>}
          </button>)}</nav>
      </div>
      <div className="sidebar-bottom">
        <span className="staff-avatar">FD</span><span><strong>Front desk</strong><small>Operations workspace</small></span>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <div className="crumb"><button className="icon-button hamburger" onClick={() => setMobile(!mobile)} aria-label="Open navigation" aria-expanded={mobile}><Menu size={22}/></button>
          <span>Workspace</span><ChevronRight size={15}/><strong>{page}</strong></div>
        <div className="header-actions">
          <label className="mode"><span className={'mode-dot' + (live ? ' live' : '')}/><select aria-label="Data source" value={live ? 'live' : 'demo'} onChange={e => { setLive(e.target.value === 'live'); setDetail(null); }}>
            <option value="demo">Demo mode</option>{!standalone && <option value="live">Local backend</option>}</select><ChevronDown size={13}/></label>
          <button className="primary new-booking" onClick={() => setBooking(true)}><Plus size={17}/><span>New reservation</span></button>
        </div>
      </header>
      <main>
        {page === 'Overview' ? <section className="hero">
          <div className="hero-content"><div className="hero-date"><CalendarDays size={15}/> {dateLabel(date)}</div>
            <h1>Front desk overview</h1>
            <p>Keep track of rooms, reservations and today's arrivals.</p>
            <button onClick={() => go('Arrivals')}>View arrivals <ArrowRight size={16}/></button>
          </div>
        </section> : <div className="page-title"><h1>{page}</h1>
          <p>{page === 'Hotel services' ? 'Find hotel facilities, hours and locations.' : page === 'Rooms' ? 'Check room-type availability for a stay.' : 'Find bookings and review arrival details by date.'}</p></div>}

        {page === 'Overview' && <section className="stats" aria-label="Hotel at a glance">
          <Stat icon={<BedDouble/>} label="Occupancy" value={live ? '—' : '79%'} sub={live ? 'Room status unavailable' : '198 of 250 rooms occupied'} tone="sage"/>
          <Stat icon={<ArrowDownLeft/>} label="Arrivals" value={connection.loading && live ? '…' : live && connection.text ? '—' : String(rows.length)} sub={live ? 'Reservations on this date' : 'Scheduled for this date'} tone="blue"/>
          <Stat icon={<ArrowUpRight/>} label="Departures" value={live ? '—' : '24'} sub={live ? 'Checkout service pending' : 'Scheduled checkouts'} tone="sand"/>
          <Stat icon={<Sparkles/>} label="Rooms ready" value={live ? '—' : '36'} sub={live ? 'Housekeeping service pending' : 'Clean and inspected'} tone="sage"/>
        </section>}

        {(['Overview', 'Arrivals', 'Reservations'] as Page[]).includes(page) && <div className={page === 'Overview' ? 'overview-grid' : ''}>
          <section className="panel">
            <div className="panel-head"><div><h2>{page === 'Reservations' ? 'Reservation list' : page === 'Arrivals' ? 'Arrival list' : 'Arrivals schedule'}</h2><p>{dateLabel(date)}</p></div>
              {page === 'Overview' ? <button className="text-button" onClick={() => go('Arrivals')}>View all <ArrowRight size={15}/></button>
                : <div className="filters"><label className="search"><Search size={17}/><input aria-label="Search reservations" placeholder="Search reservations" value={query} onChange={e => setQuery(e.target.value)}/></label>
                  <input aria-label="Arrival date" type="date" value={date} onChange={e => { if (e.target.value) setDate(e.target.value); }}/>
                  {live && <button className="icon-button" aria-label="Refresh arrivals" onClick={() => setRefresh(v => v + 1)}><RefreshCw size={17}/></button>}</div>}
            </div>
            {live && connection.text && <p role="alert" className="error panel-message">{connection.text}</p>}
            {live && connection.loading && <p role="status" className="panel-message muted">Loading arrivals…</p>}
            {show.length ? <div className="table-wrap"><table><thead><tr><th>Guest / booking</th><th>Room</th><th>Arrival</th><th>Status</th><th><span className="sr-only">Details</span></th></tr></thead>
              <tbody>{show.map((stay, index) => <tr key={stay.id}>
                <td><div className="guest"><span className={'guest-avatar c' + index % 4}>{stay.name.split(' ').slice(0, 2).map(w => w[0]).join('')}</span>
                  <span><strong>{stay.name}</strong><small>{stay.id.length > 12 ? stay.id.slice(0, 8).toUpperCase() : stay.id}</small></span></div></td>
                <td><strong>{stay.room}</strong><small>{roomLabel[stay.roomType] ?? stay.roomType}</small></td><td>{stay.time}</td>
                <td><span className={'status ' + stay.status.toLowerCase().replace(' ', '-')}>{stay.status}</span></td>
                <td><button className="icon-button" aria-label={'View ' + stay.name} onClick={() => setDetail(stay)}><ChevronRight size={17}/></button></td>
              </tr>)}</tbody></table></div> : !(live && (connection.loading || connection.text)) && <p className="panel-message muted">{query ? 'No reservations match your search.' : 'No arrivals for this date.'}</p>}
          </section>
          {page === 'Overview' && <section className="panel readiness">
            <div className="panel-head"><div><h2>Room readiness</h2><p>Housekeeping status</p></div><span className="readiness-icon"><ClipboardList size={20}/></span></div>
            {live ? <p className="panel-message muted">Room readiness will appear when the housekeeping service is connected.</p> :
              <div className="readiness-inner">
                <div className="readiness-number"><strong>36</strong><span>rooms ready</span></div>
                <div className="progress" aria-label="36 ready, 12 cleaning, 4 out of service"><i/><i/><i/></div>
                {[['Ready', '36', 'ready'], ['Cleaning', '12', 'cleaning'], ['Out of service', '4', 'blocked']].map(([label, count, cls]) =>
                  <div className="legend" key={label}><span><i className={cls}/>{label}</span><strong>{count}</strong></div>)}
              </div>}
            <button className="secondary full" onClick={() => go('Rooms')}>Check availability <ArrowRight size={16}/></button>
          </section>}
        </div>}
        {page === 'Rooms' && <RoomSearch key={String(live)} live={live}/>}
        {page === 'Hotel services' && <section className="service-grid" aria-label="Hotel services">
          {services.map(s => <button className="panel service" key={s.name} onClick={() => setService(s)}><span className="readiness-icon"><s.icon size={22}/></span><h2>{s.name}</h2><p>{s.detail}</p><span className="text-button">View details <ArrowRight size={15}/></span></button>)}</section>}
        <footer>The Linden House <span>·</span> Hotel operations</footer>
      </main>
    </div>
    {booking && <Booking live={live} initial={date} onClose={() => setBooking(false)} onBooked={booked}/>}
    {detail && <Modal title="Reservation details" onClose={() => setDetail(null)}>
      <dl className="details">{[['Guest or booking', detail.name], ['Reference', detail.id], ['Room', detail.room + ' · ' + (roomLabel[detail.roomType] ?? detail.roomType)],
        ['Check-in', dateLabel(detail.arrival)], ['Check-out', dateLabel(detail.departure)], ['Status', detail.status]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {!live && detail.status !== 'Checked in' && <div className="dialog-actions"><button className="primary" onClick={() => {
        saveDemo(demo.map(stay => stay.id === detail.id ? { ...stay, status: 'Checked in' } : stay));
        setDetail(null); setToast('Guest checked in · demo');
      }}>Mark checked in</button></div>}
    </Modal>}
    {service && <Modal title={service.name} onClose={() => setService(null)}><p className="muted">{service.detail}</p>
      <dl className="details"><div><dt>Sample location</dt><dd>{service.place}</dd></div><div><dt>Sample operating hours</dt><dd>{service.hours}</dd></div></dl>
    </Modal>}
    {toast && <div className="toast" role="status"><span>{toast}</span><button className="icon-button" aria-label="Dismiss message" onClick={() => setToast('')}><X size={17}/></button></div>}
  </div>;
}

function Stat({ icon, label, value, sub, tone }: { icon: ReactNode; label: string; value: string; sub: string; tone: string }) {
  return <div className="stat panel"><div><span className="stat-label">{label}</span><strong>{value}</strong><small>{sub}</small></div><span className={'stat-icon ' + tone}>{icon}</span></div>;
}

function RoomSearch({ live }: { live: boolean }) {
  const [arrival, setArrival] = useState(localDate());
  const [departure, setDeparture] = useState(localDate(1));
  const [result, setResult] = useState<Offer[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function search(e: FormEvent) {
    e.preventDefault(); setError(''); setResult(null);
    const duration = (Date.parse(departure) - Date.parse(arrival)) / 86400000;
    if (!(duration >= 1 && duration <= 30)) { setError('Select a stay of 1 to 30 nights.'); return; }
    setLoading(true);
    try { setResult(live ? await availability(arrival, departure, AbortSignal.timeout(8000)) : demoOffers(arrival, departure)); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not load room availability.'); }
    finally { setLoading(false); }
  }
  return <section className="panel room-search"><form className="date-fields" onSubmit={search}>
    <label>Check-in<input type="date" value={arrival} min={localDate()} onChange={e => { setArrival(e.target.value); setResult(null); }} required disabled={loading}/></label>
    <label>Check-out<input type="date" value={departure} min={arrival} onChange={e => { setDeparture(e.target.value); setResult(null); }} required disabled={loading}/></label>
    <button className="primary" disabled={loading}><Search size={16}/> {loading ? 'Searching…' : 'Search rooms'}</button>
  </form>
  {error && <p role="alert" className="error">{error}</p>}
  {result?.length === 0 && <p className="muted">No rooms are available for these dates.</p>}
  {result && <div className="room-results">{result.map(o => <div className="offer" key={o.roomType}><BedDouble size={22}/><span>{roomLabel[o.roomType] ?? o.roomType}<small>{o.available} available</small></span><strong>{money(o.total, o.currency)}</strong></div>)}</div>}
  </section>;
}

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
