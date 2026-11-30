/**
 * Animated scenes that live inside an existing card, drawn in the style of the
 * Profil family illustration. They have no background of their own: the card's
 * edge masks them, so the characters look cut off by the card.
 */
export type SceneName = 'riwayat' | 'darurat';

export function CardScene({ name }: { name: SceneName }) {
  return (
    <div className={`card-scene card-scene-${name}`} aria-hidden="true">
      <svg viewBox="0 0 360 150" preserveAspectRatio="xMaxYMax meet">
        {name === 'riwayat' ? <Riwayat /> : <Darurat />}
      </svg>
    </div>
  );
}

/* The elder, as in the Profil drawing: grey hair, lilac top, watch on the wrist. */
function Elder() {
  return (
    <>
      <path d="M26 190v-16c0-20 18-37 39-37h22c18 0 33 16 33 34v19" fill="#bc9ee8" />
      <path d="M66 121h15v26H66z" fill="#a96958" />
      <g className="scene-nod">
        <path d="M44 105c-3-12 3-25 12-29 4-8 20-11 28-5 12 0 20 9 19 22l-2 15-12 15-31 3z" fill="#dfd0e7" />
        <path d="M52 99c13-3 23-9 29-17 4 7 9 12 16 15v12c0 16-10 25-23 25-14 0-23-12-23-26z" fill="#d39272" />
        <path d="M59 104h11m9 0h11m-20 0h9m-9 12c4 4 9 4 13 0" stroke="#4e3448" strokeWidth="1.7" strokeLinecap="round" fill="none" />
      </g>
      <path d="m46 162 12 16h34l17-10" stroke="#d39272" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <rect x="86" y="173" width="13" height="11" rx="3" fill="#211337" stroke="#bc9eff" strokeWidth="1" />
      <path d="M89 178.5h7" stroke="#dabaff" strokeWidth="1.4" strokeLinecap="round" />
    </>
  );
}

/* The caregiver, as in the Profil drawing, holding a phone. */
function Caregiver({ phoneClass = 'scene-tilt' }: { phoneClass?: string }) {
  return (
    <>
      <path d="M43 190v-13c0-24 18-43 43-43h19c18 0 33 14 36 31l5 25" fill="#986cdd" />
      <path d="M84 123h14v22H84z" fill="#bd795c" />
      <g className="scene-nod">
        <path d="M69 107c-5-24 8-40 28-40 20 0 29 15 24 33l-8 14-39 4z" fill="#211337" />
        <path d="M76 96c10 0 21-6 27-15 4 7 9 9 14 10v16c0 15-10 27-23 27-12 0-22-12-22-27v-9z" fill="#df9b78" />
        <path d="M92 105l5 1m12-2 4 1m-17 10c4 5 9 5 13 0" stroke="#472439" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      </g>
      <path d="M58 170l19 14h29l20-19" stroke="#df9b78" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <g className={phoneClass}>
        <rect x="119" y="142" width="28" height="42" rx="5" transform="rotate(-12 119 142)" fill="#f3e7ff" />
        <path d="m126 161 5-1 2-4 3 6 3-4 6-1" stroke="#693af5" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="m119 172 12-7" stroke="#df9b78" strokeWidth="6" strokeLinecap="round" />
      </g>
    </>
  );
}

/** Caregiver beside a small history chart, on the light Rentang pembacaan panel. */
function Riwayat() {
  return (
    <>
      <circle cx="96" cy="88" r="58" fill="#e2d4f7" />
      <g transform="translate(6 -40)"><Caregiver /></g>
      <rect x="168" y="26" width="182" height="112" rx="12" fill="#211337" />
      <path d="M182 54h154M182 82h154M182 110h154" stroke="#3b2a53" strokeDasharray="3 6" />
      {[0, 1, 2, 3, 4, 5].map(i => (
        <rect key={i} className="scene-bar" style={{ animationDelay: `${i * 0.18}s` }} x={188 + i * 26} y="100" width="12" height="28" rx="3" fill="#4b3470" />
      ))}
      <Trace d="M184 106l26-10 26 6 26-26 26 12 26-20 22 14" stroke="#c5a5ff" width={3} slow />
      <circle className="scene-ping" cx="334" cy="72" r="5" fill="#f56e36" />
    </>
  );
}

/** The SOS travelling from the elder's watch to the caregiver's phone, on the dark status card. */
function Darurat() {
  return (
    <>
      <g transform="translate(-10 -40)"><Elder /></g>
      <circle className="scene-ripple" cx="82" cy="138" r="12" fill="none" stroke="#ff8a66" strokeWidth="3" />
      <circle className="scene-ripple" style={{ animationDelay: '.7s' }} cx="82" cy="138" r="12" fill="none" stroke="#ff8a66" strokeWidth="3" />
      <rect x="96" y="22" width="56" height="28" rx="14" fill="#c42f45" />
      <text x="124" y="41" textAnchor="middle" fill="#fff" fontFamily="Bricolage Grotesque, Geist, sans-serif" fontWeight="800" fontSize="15">SOS</text>
      <path className="scene-flow" d="M136 96h68" stroke="#ff8a66" strokeWidth="2" strokeLinecap="round" strokeDasharray="4 6" />
      <g transform="translate(196 -40)"><Caregiver phoneClass="scene-ring" /></g>
      <path className="scene-arc" d="M342 100q8-9 0-19" stroke="#ff8a66" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path className="scene-arc" style={{ animationDelay: '.25s' }} d="M350 106q15-15 0-32" stroke="#ff8a66" strokeWidth="3" fill="none" strokeLinecap="round" />
    </>
  );
}

/** A line that keeps a faint base and redraws a bright copy on top, so it is never empty. */
function Trace({ d, stroke, width, slow = false }: { d: string; stroke: string; width: number; slow?: boolean }) {
  return (
    <>
      <path d={d} stroke={stroke} strokeWidth={width} opacity=".28" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path className={slow ? 'scene-trace scene-trace-slow' : 'scene-trace'} d={d} stroke={stroke} strokeWidth={width} fill="none" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
    </>
  );
}
