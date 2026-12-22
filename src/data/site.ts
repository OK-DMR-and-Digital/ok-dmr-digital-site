export const site = {
  name: 'OK DMR & Digital',
  legalName: 'Oklahoma DMR And Digital Society',
  ein: '43-2880113',
  shortName: 'OK DMR',
  tagline: 'DMR, AREDN and LoRa based mesh networks in the Oklahoma City metro',
  blurb:
    'We are a nonprofit amateur radio group around Oklahoma City interested in DMR, AREDN and LoRa based mesh networks. We meet once a month and talk the rest of the time on Discord and Telegram.',
  region: 'Oklahoma City metro',

  // Kept in two parts so the address is never whole in anything we ship; render it with EmailLink.
  email: { user: 'info', domain: 'okdmranddigital.org' },

  // There is no club callsign. Discord is the front door.
  links: {
    telegram: 'https://t.me/OK_DMR_digital',
    discord: 'https://discord.gg/m3XqXqBMRW',
  },

  discordGuildId: '1386106599755743262',

  dmrPrefix: '3140',
  meeting: {
    when: 'Third Saturday of the month, 2:00 – 4:00 PM',
    where: 'Wilshire Gun, 615 W Wilshire Blvd, Oklahoma City, OK 73116',
    venue: 'Wilshire Gun',
    city: 'Oklahoma City',
  },
} as const;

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
      'Analog voice on repeaters around the metro. This is where most new hams start — a handheld, a repeater list, and you are on the air.',
    license: 'Technician class or higher',
  },
  {
    id: 'DMR',
    name: 'DMR',
    summary: 'Digital voice with talkgroups and worldwide linking.',
    detail:
      'Two time slots per repeater, Brandmeister-connected talkgroups, and clean audio at the edge of coverage. The Oklahoma talkgroup numbers are on the Voice page.',
    license: 'Technician class or higher',
  },
  {
    id: 'AREDN',
    name: 'AREDN',
    summary: 'A high-speed IP mesh on ham microwave bands.',
    detail:
      'Outdoor 5.8 GHz wifi gear running AREDN firmware forms a self-healing IP network carrying VoIP, chat, cameras and file services with no ISP involved.',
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

// Numbers and names are from the published Oklahoma list — public network data.
// Timeslot and static/dynamic are deliberately absent: they are set per repeater, so
// there is no single correct value to publish. /voice says to check with the owner.
export const talkgroups: {
  tg: string;
  name: string;
  note: string;
}[] = [
  {
    tg: '3140',
    name: 'Oklahoma',
    note: 'Statewide. Ten minute limit per conversation — keep it moving.',
  },
  {
    tg: '31400',
    name: 'OK TAC',
    note: 'Tactical. Kept clear for drills and incidents — move here off the statewide group.',
  },
  {
    tg: '31401',
    name: 'OK Central',
    note: 'The Oklahoma City metro group. This is the one to leave scanning.',
  },
  {
    tg: '31402',
    name: 'OK East',
    note: 'Eastern Oklahoma regional traffic.',
  },
  {
    tg: '31403',
    name: 'YSF Oklahoma Link',
    note: 'Bridged to the Oklahoma System Fusion reflector. Cross-mode, so allow for delay.',
  },
  {
    tg: '31404',
    name: 'SE OK EM TAC',
    note: 'Southeast Oklahoma emergency tactical.',
  },
  {
    tg: '31408',
    name: 'Oklahoma WX',
    note: 'Skywarn spotter traffic during active warnings only.',
  },
];

// `for` decides which network page each link appears on.
export const relatedNetworks: {
  name: string;
  for: 'mesh' | 'voice' | 'aredn';
  what: string;
  href: string;
  note: string;
}[] = [
  {
    name: 'Brandmeister',
    for: 'voice',
    what: 'The DMR network the Oklahoma repeaters link into',
    href: 'https://brandmeister.network',
    note: 'Live dashboard of every repeater, talkgroup and active transmission.',
  },
  {
    name: 'AREDN',
    for: 'aredn',
    what: 'Firmware and docs for the high-speed mesh',
    href: 'https://www.arednmesh.org',
    note: 'Supported hardware list, firmware images and the tunnel directory.',
  },
  {
    name: 'Meshtastic',
    for: 'mesh',
    what: 'The larger of the two LoRa mesh projects',
    href: 'https://meshtastic.org',
    note: 'Web flasher, apps and the setup guide we point every new node at.',
  },
  {
    name: 'MeshCore',
    for: 'mesh',
    what: 'The other LoRa mesh firmware',
    href: 'https://meshcore.io',
    note: 'Web flasher, companion apps for every platform, and the supported hardware list. End-to-end encrypted, and a different routing approach to Meshtastic.',
  },
  {
    name: 'RadioID.net',
    for: 'voice',
    what: 'Where DMR IDs come from',
    href: 'https://radioid.net',
    note: 'Free, one per operator, issued in a day or two. Needed before you transmit.',
  },
];

// There are no recurring on-air nets. The monthly meetup in `site.meeting` is the
// only scheduled thing the group does — do not add a net schedule without one.

// Nodes the group has put up as a group, as opposed to the many run by individual
// members. Add rows as more go up; `status` is a closed set so a typo fails the build.
export type NodeStatus =
  | 'Deployed'
  | 'Awaiting installation'
  | 'Building hardware'
  | 'Acquiring hardware';

export const nodes: {
  name: string;
  // The node's short name as it shows up on the mesh.
  shortcode?: string;
  network: 'Meshtastic' | 'MeshCore';
  role?: string;
  city: string;
  status: NodeStatus;
  // [latitude, longitude]. Nodes with a position get a map thumbnail.
  coords?: [number, number];
  // Matches the `node` column in Turso, written by the ESP32 poller. Only nodes
  // that actually report get an expandable row; the rest have nothing to show.
  metricsNode?: string;
}[] = [
  {
    name: 'Physical Science Building',
    shortcode: 'PSBR',
    network: 'Meshtastic',
    role: 'Router',
    city: 'Norman',
    status: 'Deployed',
    coords: [35.20935, -97.44728],
    metricsNode: 'phy-sci-mt',
  },
  {
    name: 'Edmond South Tower',
    shortcode: 'EsNs',
    network: 'Meshtastic',
    role: 'Router Late',
    city: 'Edmond',
    status: 'Deployed',
    coords: [35.6228, -97.48951],
    metricsNode: 'edm-south-twr-mt',
  },
  {
    name: 'Edmond Granary',
    shortcode: 'GrAn',
    network: 'Meshtastic',
    role: 'Router Late',
    city: 'Edmond',
    status: 'Awaiting installation',
    coords: [35.6526, -97.48427],
    metricsNode: 'edm-granary-mt',
  },
  {
    name: 'Phy Sci Bldg',
    network: 'MeshCore',
    role: 'Repeater',
    city: 'Norman',
    status: 'Deployed',
    coords: [35.20935, -97.44728],
  },
];

export const meshSettings = {
  meshtastic: {
    label: 'Meshtastic',
    blurb:
      'Position precision is the one judgement call here — it is yours to make, but the more precise people are, the better our coverage map gets.',
    rows: [
      { key: 'Region', value: 'US' },
      { key: 'Modem preset', value: 'LONG_FAST' },
      { key: 'Frequency slot', value: '20' },
      { key: 'Primary channel', value: 'LongFast' },
      { key: 'Channel PSK', value: 'AQ== (default)' },
      { key: 'Hop limit', value: '5' },
      {
        key: 'Position precision',
        value: 'As precise as you are comfortable with',
        prose: true, // rendered as text, not monospace — see SettingsTabs
      },
    ],
  },
  meshcore: {
    label: 'MeshCore',
    blurb:
      'Use the built-in USA/Canada (Recommended) preset rather than setting these by hand. It is what everyone else defaults to, so picking it is what puts you on the same network. The values below are what that preset selects.',
    rows: [
      { key: 'Preset', value: 'USA/Canada (Recommended)', prose: true },
      { key: 'Frequency', value: '910.525 MHz' },
      { key: 'Spreading factor', value: 'SF7' },
      { key: 'Bandwidth', value: '62.5 kHz' },
      { key: 'Coding rate', value: 'CR5' },
    ],
  },
};

// The chip a LoRa board is built on decides its power draw and features, so the buying
// guide explains the two platforms first.
export type MeshChip = 'ESP32-S3' | 'nRF52840';

export const meshPlatforms: {
  name: string;
  blurb: string;
  good: string[];
  bad: string[];
}[] = [
  {
    name: 'ESP32',
    blurb:
      'The most common and cheapest boards. Wifi and Bluetooth are built in, so a node can also join your home network — but it draws more power, which suits something plugged in better than a battery or solar node.',
    good: ['Lowest cost', 'Wifi and Bluetooth', 'Widest choice of boards'],
    bad: ['Higher power draw'],
  },
  {
    name: 'nRF52840',
    blurb:
      'Built on a low-power Nordic chip. Bluetooth only, no wifi, but it sips power — the usual pick for anything running on a battery or a solar panel.',
    good: ['Very low power draw', 'Best for solar and battery'],
    bad: ['No wifi'],
  },
];

// Boards are grouped by what you want the node for. `category` is a closed set so a
// typo fails the build. Prices are store list prices, checked September 2026.
export type DeviceCategory = 'tinker' | 'ready' | 'pocket' | 'roof';

export const deviceCategories: { id: DeviceCategory; name: string; blurb: string }[] = [
  {
    id: 'tinker',
    name: 'Cheapest, for tinkering',
    blurb:
      'The lowest-cost way onto the mesh: a small board with no screen, easy to take apart and experiment with.',
  },
  {
    id: 'ready',
    name: 'Best out of the box',
    blurb:
      'A screen, GPS and a rechargeable battery in a finished case. Charge it, pair your phone and you are on the mesh.',
  },
  {
    id: 'pocket',
    name: 'Card-sized trackers',
    blurb:
      'Thin, rugged and weatherproof, with GPS — made to ride in a pocket or a bag. Pair a phone to send messages.',
  },
  {
    id: 'roof',
    name: 'For the roof',
    blurb:
      'A solar node to mount somewhere high and leave running. This is the kind that extends the mesh for everyone else.',
  },
];

export const devices: {
  name: string;
  category: DeviceCategory;
  chip: MeshChip;
  price: string;
  store: string;
  href: string;
  blurb: string;
  good: string[];
  bad: string[];
}[] = [
  {
    name: 'XIAO ESP32S3 kit',
    category: 'tinker',
    chip: 'ESP32-S3',
    price: '$10.90',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/Wio-SX1262-with-XIAO-ESP32S3-p-5982.html',
    blurb: 'The cheapest option there is — a tiny board with no case.',
    good: ['Cheapest option', 'Tiny'],
    bad: ['No case', 'No screen'],
  },
  {
    name: 'XIAO ESP32S3 kit with case',
    category: 'tinker',
    chip: 'ESP32-S3',
    price: '$18.99',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/XIAO-ESP32S3-for-Meshtastic-LoRa-with-3D-Printed-Enclosure-p-6314.html',
    blurb: 'The same kit in a 3D-printed case, so it can live in a bag.',
    good: ['Still very cheap', 'Comes in a case'],
    bad: ['No screen'],
  },
  {
    name: 'Wio Tracker L1 Pro',
    category: 'ready',
    chip: 'nRF52840',
    price: '$52.99',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/Wio-Tracker-L1-Pro-p-6454.html',
    blurb: 'Rugged case, 1.3-inch OLED screen, GPS and a rechargeable battery.',
    good: ['Low power draw', 'Screen and buttons', 'GPS'],
    bad: [],
  },
  {
    name: 'Elecrow ThinkNode M5',
    category: 'ready',
    chip: 'ESP32-S3',
    price: '$54.97',
    store: 'Rokland',
    href: 'https://store.rokland.com/collections/meshtastic-all-in-one-handheld-units/products/elecrow-thinknode-m5-lora-meshtastic-lora-signal-transceiver-esp32-s3-1-54-screen-gps-915-mhz',
    blurb: '1.54-inch e-paper screen, GPS and a 1200 mAh battery.',
    good: ['E-paper screen', 'GPS'],
    bad: ['Higher power draw'],
  },
  {
    name: 'SenseCAP MeshTracker X1',
    category: 'pocket',
    chip: 'nRF52840',
    price: '$49.90',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/sensecap-meshtracker-x1-meshtastic-gps-tracker-p-6935.html',
    blurb: 'Card-sized, with dual-band GPS and up to five days on a charge.',
    good: ['Dual-band GPS', 'IP66', 'USB-C'],
    bad: [],
  },
  {
    name: 'SenseCAP T1000-E',
    category: 'pocket',
    chip: 'nRF52840',
    price: '$39.90',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/SenseCAP-Card-Tracker-T1000-E-for-Meshtastic-p-5913.html',
    blurb: 'Card-sized tracker with GPS and a 700 mAh battery.',
    good: ['GPS', 'IP65', 'Low power draw'],
    bad: [],
  },
  {
    name: 'RAK WisMesh Tag',
    category: 'pocket',
    chip: 'nRF52840',
    price: '$39.00',
    store: 'RAKwireless',
    href: 'https://store.rakwireless.com/products/wismesh-tag-meshtastic-gps-lora-tracker-ip66',
    blurb: 'Tracker with GPS and a 1000 mAh battery, pre-flashed with Meshtastic.',
    good: ['IP66', 'Pre-flashed', 'Low power draw'],
    bad: [],
  },
  {
    name: 'SenseCAP Solar Node P1-Pro',
    category: 'roof',
    chip: 'nRF52840',
    price: '$100.99',
    store: 'Seeed Studio',
    href: 'https://www.seeedstudio.com/SenseCAP-Solar-Node-P1-Pro-for-Meshtastic-LoRa-p-6412.html',
    blurb: 'Solar-powered node with GPS and a built-in battery, made to mount outdoors.',
    good: ['Solar powered', 'GPS', 'Low power draw'],
    bad: [],
  },
];

export const steps = [
  {
    n: 1,
    title: 'Pick your entry point',
    body: 'No license? Start with an inexpensive LoRa radio on the mesh today. Want voice? Study for the Technician exam — it is a 35-question multiple choice test and the question pool is public.',
  },
  {
    n: 2,
    title: 'Set up your radio',
    body: 'For the mesh, use the web flasher to load the firmware, then copy the channel and RF settings exactly — they are on the Mesh page. For voice, program the frequency, offset and tone for each FM repeater, and for DMR build a codeplug with your DMR ID. The Voice page covers both.',
  },
  {
    n: 3,
    title: 'Get on the air',
    body: 'Pair over Bluetooth, join the public channel, and say hello. For voice, listen on a local repeater or simplex frequency for a while, then key up with your callsign and say you are listening.',
  },
  {
    n: 4,
    title: 'Come to a meetup',
    body: 'Third Saturday of the month. Bring whatever you are working on — half of what is useful here is finding out what other people nearby have already tried.',
  },
];

export const faqs = [
  {
    q: 'Do I need an amateur radio license?',
    a: 'Not for Meshtastic or MeshCore — those run on unlicensed ISM spectrum. You do need at least a Technician class license for the FM, DMR and AREDN side, which is a 35-question multiple choice exam and no Morse code.',
  },
  {
    q: 'How much does it cost to get started?',
    a: 'About $30 for a basic LoRa node. A capable handheld for FM and DMR runs $80 – 200. AREDN gear depends on what you can see from where you would mount it, so ask before buying. You can come to a meetup and ask questions before buying any gear.',
  },
  {
    q: 'Is any of this private or secure?',
    a: 'It depends on the mode. FM, DMR and AREDN are amateur radio, which is legally required to be open — no encryption, so never send anything you would not want broadcast. Meshtastic and MeshCore run on unlicensed spectrum where encryption is allowed, and direct messages and private channels are both encrypted and private. Public mesh channels are encrypted too, but with a key everyone has, so treat anything sent on one as public.',
  },
  {
    q: 'What happens when the power goes out?',
    a: 'That is a lot of the appeal. None of these modes need an ISP or a carrier, and a LoRa node will run for days on a single cell. How long any given repeater stays up in an outage depends on whoever owns it — that is worth asking about before you rely on it.',
  },
  {
    q: 'Can I put a node on my roof?',
    a: 'Please do. Height matters more than anything else you can spend money on. Post your rough location to the group and somebody nearby can tell you who you would likely hear.',
  },
];

// Nav is derived from `navOrder` in each page's frontmatter — see BaseLayout.astro.
