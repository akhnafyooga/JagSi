export function LandingStoryArtwork({ scene }: { scene: 'run' | 'phone' }) {
  return (
    <svg className="landing-story-artwork" viewBox="0 0 600 440" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {scene === 'run' ? <>
        <path fill="#302045" d="M0 0h600v440H0z"/>
        <circle cx="462" cy="197" r="145" fill="#624b80"/>
        <path d="M0 350Q116 247 245 327T600 283V440H0Z" fill="#49345f"/>
        <path d="M0 398Q114 300 231 381T600 351V440H0Z" fill="#251937"/>
        <ellipse className="runner-shadow" cx="355" cy="410" rx="65" ry="8" fill="#171124" opacity=".55"/>
        <g className="runner">
          <path className="runner-leg runner-leg-back" d="m345 321-39 36-46 8" fill="none" stroke="#302039" strokeWidth="22" strokeLinecap="round" strokeLinejoin="round"/>
          <path className="runner-arm runner-arm-back" d="m349 256-36 26-32-15" fill="none" stroke="#a66b5b" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round"/>
          <path className="runner-leg runner-leg-front" d="m345 321 39 32-28 47" fill="none" stroke="#171124" strokeWidth="23" strokeLinecap="round" strokeLinejoin="round"/>
          <path d="m311 315 25-73q8-22 31-17l23 13-25 89z" fill="#eaf0da"/>
          <path d="M361 228q-22-9-19-34 2-22 26-21 24 3 23 30-1 24-30 25" fill="#cb896e"/>
          <path d="M342 204q-14-24 7-33 25-13 43 10l-4 12q-15-17-36-7l-4 17" fill="#ebe0e9"/>
          <g className="runner-arm runner-arm-front" fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d="m356 249-8 43 40-20" stroke="#cb896e" strokeWidth="16"/>
            <path d="m376 278 8-4" stroke="#f56e36" strokeWidth="16"/>
            <rect x="377" y="268" width="11" height="10" rx="3" fill="#211337"/>
          </g>
        </g>
      </> : <>
        <path fill="#39284d" d="M0 0h600v440H0z"/>
        <path d="M300 440V244a135 135 0 0 1 270 0v196" fill="#795f96"/>
        <path d="M432 110v330M300 259h270" stroke="#594572" strokeWidth="5"/>
        <path d="M0 363q160-58 303 7t297 8v62H0" fill="#261a38"/>
        <path d="M66 435v-76q0-24 24-24h69v48h128q21 0 21 24v33H66" fill="#674e83"/>
        <path d="m191 368 87 24 32 39m-85-60 74 10 45 48" fill="none" stroke="#21162e" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round"/>
        <path d="M116 387v-48q7-62 65-60l41 21 34 85-60 11z" fill="#a183c5"/>
        <g className="phone-head">
          <path d="M174 255q-6-28 14-39 27-14 43 8l5 23q2 32-28 37-24 3-34-29" fill="#d39471"/>
          <path d="M172 253q-19-26 2-41 21-15 48-2l13 21q-23-18-51 2l-6 20" fill="#251832"/>
        </g>
        <g className="phone-arm">
          <path d="m199 304 43 32 42-9" fill="none" stroke="#d39471" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round"/>
          <rect x="268" y="267" width="48" height="71" rx="8" fill="#211337" stroke="#cdb8e4" strokeWidth="3"/>
          <path d="M278 299h25m-25 9h17m-17 9h22" className="phone-screen-lines" fill="none" stroke="#e7b1ff" strokeWidth="3" strokeLinecap="round"/>
          <path className="phone-thumb" d="m279 326 10-15" fill="none" stroke="#d39471" strokeWidth="7" strokeLinecap="round"/>
        </g>
      </>}
    </svg>
  );
}
