export const site = {
  name: 'OK DMR & Digital',
  shortName: 'OK DMR',
  tagline: 'DMR, AREDN and LoRa based mesh networks in the Oklahoma City metro',
  blurb:
    'We are an informal group around Oklahoma City interested in DMR, AREDN and LoRa based mesh networks. We meet once a month and talk the rest of the time on Discord.',
  region: 'Oklahoma City metro',

  // There is no club callsign and no club email address. Discord is the front door.
  links: {
    telegram: 'https://t.me/OK_DMR_digital',
    discord: 'https://discord.gg/m3XqXqBMRW',

    // TODO: placeholders, still unused on any page
    github: 'https://github.com/example',
    donate: 'https://www.gofundme.com/f/example',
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
  network: 'Meshtastic' | 'MeshCore';
  role: string;
  city: string;
  status: NodeStatus;
  // Matches the `node` column in Turso, written by the ESP32 poller. Only nodes
  // that actually report get an expandable row; the rest have nothing to show.
  metricsNode?: string;
}[] = [
  {
    name: 'Physical Science Building',
    network: 'Meshtastic',
    role: 'Router',
    city: 'Norman',
    status: 'Deployed',
    metricsNode: 'phy-sci-mt',
  },
  {
    name: 'Phy Sci Bldg',
    network: 'MeshCore',
    role: 'Repeater',
    city: 'Norman',
    status: 'Awaiting installation',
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
    body: 'No license? Start with a $30 LoRa radio on the mesh today. Want voice? Study for the Technician exam — it is a 35-question multiple choice test and the question pool is public.',
  },
  {
    n: 2,
    title: 'Flash and configure',
    body: 'Use the web flasher, load the firmware, then copy the channel and RF settings exactly. Everything you need is on the Mesh page.',
  },
  {
    n: 3,
    title: 'Get on the air',
    body: 'Pair over Bluetooth, join the public channel, and say hello. For voice, program the Oklahoma talkgroups and listen for a while before you key up.',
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
    a: 'About $30 for a basic LoRa node. A capable handheld for FM and DMR runs $80 – 200. AREDN nodes are often repurposed surplus gear for under $50. The group itself costs nothing — there is no membership and there are no dues.',
  },
  {
    q: 'Is any of this private or secure?',
    a: 'Amateur radio is legally required to be open — never send anything you would not broadcast. Mesh channels can use a shared key, but treat that as obscurity rather than real privacy.',
  },
  {
    q: 'What happens when the power goes out?',
    a: 'That is a lot of the appeal. None of these modes need an ISP or a carrier, and a LoRa node will run for days on a single cell. How long any given repeater stays up in an outage depends on whoever owns it — that is worth asking about before you rely on it.',
  },
  {
    q: 'Can I put a node on my roof?',
    a: 'Please do. Height matters more than anything else you can spend money on. Post your rough location in Discord and somebody nearby can tell you who you would likely hear.',
  },
];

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

// Nav is derived from `navOrder` in each page's frontmatter — see BaseLayout.astro.
