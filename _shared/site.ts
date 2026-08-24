/* ---------------------------------------------------------------------------
 * Site content. This is the only file you need to edit for most changes.
 *
 * REAL — confirmed by the club:
 *   club name, service area, meeting day/time/venue, Oklahoma Brandmeister
 *   talkgroup numbers (these are public network data).
 *
 * STILL PLACEHOLDER — every entry below marked TODO. Callsign, founding year,
 *   contact addresses, repeater sites and frequencies, and net schedules are
 *   invented and MUST be replaced before this goes live. "N0CALL" is the
 *   reserved example callsign, left in deliberately so it is obvious.
 * ------------------------------------------------------------------------- */

export const site = {
  name: 'OK DMR & Digital',
  shortName: 'OK DMR',
  tagline: 'DMR, AREDN and LoRa mesh across the Oklahoma City metro',
  blurb:
    'We are a volunteer group of licensed hams and mesh operators around Oklahoma City building resilient communications that keep working when the internet and cell networks do not.',
  region: 'Oklahoma City metro',
  callsign: 'N0CALL', // TODO: club callsign
  email: 'info@example.org', // TODO: real address
  links: {
    // REAL
    telegram: 'https://t.me/OK_DMR_digital',
    discord: 'https://discord.gg/m3XqXqBMRW',
    // TODO: placeholders.
    github: 'https://github.com/example',
    map: 'https://meshmap.example.org',
    donate: 'https://www.gofundme.com/f/example',
  },
  /* REAL. Used by scripts/update-discord-event.sh to pull scheduled events. */
  discordGuildId: '1386106599755743262',
  /* DMR IDs are hierarchical: 31 = United States, the next two digits are the
   * state. 40 is Oklahoma, so every Oklahoma ID and talkgroup starts 3140. */
  dmrPrefix: '3140',
  meeting: {
    when: 'Third Saturday of the month, 2:00 – 4:00 PM',
    where: 'Wilshire Gun, 615 W Wilshire Blvd, Oklahoma City, OK 73116',
    venue: 'Wilshire Gun',
    city: 'Oklahoma City',
  },
} as const;

/** TODO: PLACEHOLDER numbers. Replace with real counts before publishing. */
export const stats = [
  { value: '140+', label: 'Mesh nodes', note: 'Meshtastic + MeshCore combined' },
  { value: '6', label: 'Repeaters', note: 'FM, DMR and AREDN backbone' },
  { value: '85 mi', label: 'Coverage', note: 'Across the metro, no infrastructure' },
  { value: '210', label: 'Members', note: 'Licensed and unlicensed welcome' },
];

/* -------------------------------------------------------------------------- */

export type Mode = 'FM' | 'DMR' | 'AREDN' | 'Mesh';

export const modes: {
  id: Mode;
  name: string;
  summary: string;
  detail: string;
  license: string;
}[] = [
  {
    id: 'FM',
    name: 'Analog FM',
    summary: 'The classic. Voice repeaters on 2m and 70cm.',
    detail:
      'Wide-area FM voice repeaters linked across the metro. This is where most new hams start, and where our weekly nets and emergency traffic live.',
    license: 'Technician class or higher',
  },
  {
    id: 'DMR',
    name: 'DMR',
    summary: 'Digital voice with talkgroups and worldwide linking.',
    detail:
      'Two time slots per repeater, Brandmeister-connected talkgroups, and clean audio at the edge of coverage. Bring a codeplug or use ours.',
    license: 'Technician class or higher',
  },
  {
    id: 'AREDN',
    name: 'AREDN',
    summary: 'A high-speed IP mesh on ham microwave bands.',
    detail:
      'Repurposed 2.4 and 5.8 GHz gear running AREDN firmware forms a self-healing IP network carrying VoIP, chat, cameras and file services with no ISP involved.',
    license: 'Technician class or higher',
  },
  {
    id: 'Mesh',
    name: 'Meshtastic / MeshCore',
    summary: 'Low-power LoRa text messaging. No license needed.',
    detail:
      'Cheap LoRa radios on ISM spectrum relay text messages for miles on a battery. Anyone can join — no license, no subscription, no carrier.',
    license: 'No license required',
  },
];

export type Repeater = {
  name: string;
  /** Station callsign the repeater IDs with. */
  callsign: string;
  mode: Mode;
  band: string;
  /** Output frequency in MHz — what you listen on. */
  freq: string;
  offset: string;
  /** PL tone for FM, colour code for DMR, firmware for AREDN. */
  tone: string;
  location: string;
  status: 'online' | 'maintenance';
  note: string;
  /** Brandmeister repeater ID. DMR only. */
  dmrId?: string;
  /** Network the repeater is linked into. DMR only. */
  network?: string;
};

/**
 * TODO: PLACEHOLDER. Every site name, frequency, offset, tone, colour code and
 * DMR ID below is invented. Replace with the club's real register — the
 * Brandmeister dashboard has the DMR rows, and the OK repeater council list has
 * the FM ones.
 */
export const repeaters: Repeater[] = [
  {
    name: 'OKC Downtown',
    callsign: 'N0CALL',
    mode: 'FM',
    band: '2m',
    freq: '146.940',
    offset: '-0.600',
    tone: 'PL 141.3',
    location: 'Downtown Oklahoma City',
    status: 'online',
    note: 'Primary club repeater. Weekly net Tuesdays.',
  },
  {
    name: 'Edmond UHF',
    callsign: 'N0CALL',
    mode: 'FM',
    band: '70cm',
    freq: '442.100',
    offset: '+5.000',
    tone: 'PL 141.3',
    location: 'Edmond',
    status: 'online',
    note: 'Links to OKC Downtown during emergencies.',
  },
  {
    name: 'OKC Metro DMR',
    callsign: 'N0CALL',
    mode: 'DMR',
    band: '70cm',
    freq: '443.2250',
    offset: '+5.000',
    tone: 'CC1',
    location: 'Oklahoma City',
    status: 'online',
    note: 'TS1 statewide and worldwide, TS2 metro local.',
    dmrId: '314001',
    network: 'Brandmeister',
  },
  {
    name: 'Norman DMR',
    callsign: 'N0CALL',
    mode: 'DMR',
    band: '70cm',
    freq: '444.5875',
    offset: '+5.000',
    tone: 'CC1',
    location: 'Norman',
    status: 'maintenance',
    note: 'Antenna replacement scheduled — intermittent.',
    dmrId: '314002',
    network: 'Brandmeister',
  },
  {
    name: 'Metro Backbone',
    callsign: 'N0CALL',
    mode: 'AREDN',
    band: '5.8 GHz',
    freq: '5825',
    offset: '—',
    tone: 'AREDN 3.24',
    location: 'Oklahoma City',
    status: 'online',
    note: 'Backbone sector. 10 dB fade margin to Edmond.',
  },
  {
    name: 'Edmond Mesh AP',
    callsign: 'N0CALL',
    mode: 'AREDN',
    band: '2.4 GHz',
    freq: '2397',
    offset: '—',
    tone: 'AREDN 3.24',
    location: 'Edmond',
    status: 'online',
    note: 'Open access point for portable AREDN nodes.',
  },
];

/* ------------------------------- Talkgroups ------------------------------- */

/**
 * Oklahoma Brandmeister talkgroups. 31 = United States, 40 = Oklahoma.
 *
 * SOURCED — `tg` and `name` come from the published Oklahoma talkgroup list.
 *   The one edit: 3140 is published as "Oklahoma – 10 Minute Limit"; the limit
 *   is moved into the note so the name column stays scannable.
 *
 * TODO: NOT SOURCED — `slot`, `kind` and every `note` are written here, not
 *   taken from the list, which carries numbers and names only. Timeslot and
 *   static/dynamic are configured per repeater, so confirm all three columns
 *   against the club's own codeplug before publishing.
 *
 * Do not add a talkgroup to this array without a source. TG 9 was in an
 * earlier draft as a conventional local-only group and was removed for
 * exactly that reason — it is a common convention, not a verified entry.
 *
 * Static groups are always connected — key up and you are heard.
 * Dynamic groups have to be woken with a short PTT before they will pass
 * traffic, and drop again after a few minutes of silence.
 */
export const talkgroups: {
  tg: string;
  name: string;
  slot: 1 | 2;
  kind: 'static' | 'dynamic';
  note: string;
}[] = [
  {
    tg: '3140',
    name: 'Oklahoma',
    slot: 1,
    kind: 'static',
    note: 'Statewide. Ten minute limit per conversation — keep it moving.',
  },
  {
    tg: '31400',
    name: 'OK TAC',
    slot: 2,
    kind: 'dynamic',
    note: 'Tactical. Kept clear for drills and incidents — move here off the statewide group.',
  },
  {
    tg: '31401',
    name: 'OK Central',
    slot: 2,
    kind: 'static',
    note: 'The Oklahoma City metro group. This is the one to leave scanning.',
  },
  {
    tg: '31402',
    name: 'OK East',
    slot: 2,
    kind: 'dynamic',
    note: 'Eastern Oklahoma regional traffic.',
  },
  {
    tg: '31403',
    name: 'YSF Oklahoma Link',
    slot: 2,
    kind: 'dynamic',
    note: 'Bridged to the Oklahoma System Fusion reflector. Cross-mode, so allow for delay.',
  },
  {
    tg: '31404',
    name: 'SE OK EM TAC',
    slot: 2,
    kind: 'dynamic',
    note: 'Southeast Oklahoma emergency tactical.',
  },
  {
    tg: '31408',
    name: 'Oklahoma WX',
    slot: 2,
    kind: 'dynamic',
    note: 'Skywarn spotter traffic during active warnings only.',
  },
];

/* --------------------------- Neighbouring networks ------------------------ */

/**
 * The club does not run everything in the region, and pretending otherwise
 * sends newcomers down dead ends. These are the projects we hand people off to.
 */
export const relatedNetworks = [
  {
    name: 'Brandmeister',
    what: 'The DMR network our repeaters link into',
    href: 'https://brandmeister.network',
    note: 'Live dashboard of every repeater, talkgroup and active transmission.',
  },
  {
    name: 'AREDN',
    what: 'Firmware and docs for the high-speed mesh',
    href: 'https://www.arednmesh.org',
    note: 'Supported hardware list, firmware images and the tunnel directory.',
  },
  {
    name: 'OkieMesh',
    what: 'The statewide Meshtastic community',
    href: 'https://okiemesh.org',
    note: 'Where Oklahoma LoRa mesh coverage and channel settings actually live. Start here.',
  },
  {
    name: 'Meshtastic',
    what: 'The upstream LoRa mesh project',
    href: 'https://meshtastic.org',
    note: 'Web flasher, apps and the setup guide we point every new node at.',
  },
  {
    name: 'RadioID.net',
    what: 'Where DMR IDs come from',
    href: 'https://radioid.net',
    note: 'Free, one per operator, issued in a day or two. Needed before you transmit.',
  },
];

/** TODO: PLACEHOLDER. Confirm every day, time and frequency with the club. */
export const nets = [
  {
    name: 'Weekly Tech Net',
    day: 'Tuesday',
    dayIndex: 2,
    time: '20:00',
    where: '146.940 (PL 141.3)',
    mode: 'FM' as Mode,
    note: 'Open discussion, swap and shop, new-ham Q&A.',
  },
  {
    name: 'Digital Voice Net',
    day: 'Thursday',
    dayIndex: 4,
    time: '20:30',
    where: 'DMR TG 31401 (OK Central), TS2',
    mode: 'DMR' as Mode,
    note: 'Check in from the repeater or a hotspot.',
  },
  {
    name: 'Mesh Check-In',
    day: 'Sunday',
    dayIndex: 0,
    time: '19:00',
    where: 'Meshtastic OkieMesh + MeshCore public',
    mode: 'Mesh' as Mode,
    note: 'Text-only. Post your node name and RF hop count.',
  },
  {
    name: 'AREDN Services Night',
    day: 'Wednesday',
    dayIndex: 3,
    time: '19:30',
    where: 'AREDN mesh chat + 442.100',
    mode: 'AREDN' as Mode,
    note: 'First Wednesday only. Bring a node to link up.',
  },
];

/* --------------------------- Mesh radio settings -------------------------- */

export const meshSettings = {
  meshtastic: {
    label: 'Meshtastic',
    blurb: 'Match these exactly or your radio will not see the network.',
    rows: [
      { key: 'Region', value: 'US' },
      { key: 'Modem preset', value: 'LONG_FAST' },
      { key: 'Frequency slot', value: '20' },
      { key: 'Primary channel', value: 'OkieMesh' },
      { key: 'Channel PSK', value: 'AQ== (default)' },
      { key: 'Hop limit', value: '5' },
      { key: 'MQTT uplink', value: 'Disabled' },
      { key: 'Position precision', value: 'Low (~1 km)' },
    ],
  },
  meshcore: {
    label: 'MeshCore',
    blurb: 'Companion and repeater nodes share the same RF parameters.',
    rows: [
      { key: 'Frequency', value: '910.525 MHz' },
      { key: 'Bandwidth', value: '250 kHz' },
      { key: 'Spreading factor', value: '11' },
      { key: 'Coding rate', value: '5' },
      { key: 'TX power', value: '22 dBm' },
      { key: 'Public channel', value: 'OKDD-public' },
      { key: 'Repeater name prefix', value: 'OKDD-' },
      { key: 'Flood advert interval', value: '240 min' },
    ],
  },
};

export const devices = [
  {
    name: 'Heltec V3',
    price: '$25 – 35',
    tier: 'Start here',
    blurb: 'Cheapest way onto the mesh. Add an 18650 cell and a better antenna.',
    good: ['Lowest cost', 'Tiny', 'USB-C'],
    bad: ['Fragile antenna connector'],
  },
  {
    name: 'RAK WisBlock',
    price: '$40 – 75',
    tier: 'Best all-round',
    blurb: 'Modular, very low power draw, the usual pick for a solar node.',
    good: ['Sips power', 'Modular sensors', 'Solid RF'],
    bad: ['Needs an enclosure'],
  },
  {
    name: 'LilyGO T-Deck',
    price: '$70 – 110',
    tier: 'Standalone',
    blurb: 'Keyboard and screen built in — message without pairing a phone.',
    good: ['No phone needed', 'Great for go-bags'],
    bad: ['Battery life', 'Small keys'],
  },
  {
    name: 'Station G2',
    price: '$90 – 130',
    tier: 'Fixed node',
    blurb: 'High-power desktop node for a permanent home or repeater site.',
    good: ['High TX power', 'Ethernet option'],
    bad: ['Mains powered'],
  },
];

export const steps = [
  {
    n: 1,
    title: 'Pick your entry point',
    body: 'No license? Start with a $30 LoRa radio on the mesh today. Want voice? Study for the Technician exam — we run a free class quarterly.',
  },
  {
    n: 2,
    title: 'Flash and configure',
    body: 'Use the web flasher, load the firmware, then copy our channel and RF settings exactly. Everything you need is on the Settings page.',
  },
  {
    n: 3,
    title: 'Get on the air',
    body: 'Pair over Bluetooth, join the public channel, and say hello. For voice, program the repeater list and check into the Tuesday net.',
  },
  {
    n: 4,
    title: 'Fill a gap',
    body: 'Coverage grows one node at a time. Check the map for dead zones and put a solar node on a hill. We will help you site it.',
  },
];

export const faqs = [
  {
    q: 'Do I need an amateur radio license?',
    a: 'Not for Meshtastic or MeshCore — those run on unlicensed ISM spectrum. You do need at least a Technician class license for the FM, DMR and AREDN side, which is a 35-question multiple choice exam and no Morse code.',
  },
  {
    q: 'How much does it cost to get started?',
    a: 'About $30 for a basic LoRa node. A capable handheld for FM and DMR runs $80 – 200. AREDN nodes are often repurposed surplus gear for under $50. Club membership is $20 a year and entirely optional.',
  },
  {
    q: 'Is any of this private or secure?',
    a: 'Amateur radio is legally required to be open — never send anything you would not broadcast. Mesh channels can use a shared key, but treat that as obscurity rather than real privacy.',
  },
  {
    q: 'What happens when the power goes out?',
    a: 'That is the point. Our repeaters have battery and generator backup, the AREDN backbone runs on solar, and mesh nodes run for days on a single cell. The network does not need an ISP or a carrier.',
  },
  {
    q: 'Can I put a node on my roof?',
    a: 'Please do. Height is everything. Message us on Discord with your rough location and we will tell you what the coverage model predicts and which neighbours you would link to.',
  },
  {
    q: 'Do you help with emergency communications?',
    a: 'Yes. We run quarterly drills and keep the tactical talkgroups clear for served-agency traffic. Training is open to any member, licensed or not.', // TODO: confirm any formal ARES/RACES or county EM affiliation before claiming one.
  },
];

/* --------------------------------- Support -------------------------------- */

/** Site rent, backhaul and solar are the recurring costs a club actually has. */
export const support = {
  blurb:
    'Every repeater sits on somebody else’s tower, and towers cost money. Dues cover the day to day; anything beyond that goes straight into hardware for the next site.',
  uses: [
    'Tower site rent and electricity',
    'Backhaul radios and feedline',
    'Solar and battery for the mesh backbone',
    'Loaner radios for new members',
  ],
};

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/network', label: 'Network' },
  { href: '/get-started', label: 'Get Started' },
  { href: '/settings', label: 'Settings' },
  { href: '/about', label: 'About' },
];
