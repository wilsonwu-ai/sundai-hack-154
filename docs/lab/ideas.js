// Credits follow the Hack 154 ideas board. The examples and results are ours.
const seal = ['Microsoft SEAL', 'https://github.com/microsoft/SEAL'];
const nist = ['NIST Secure Hash Standard', 'https://csrc.nist.gov/pubs/fips/180-4/upd1/final'];
// Projects other teams built at Hack 154 that match one of these ideas. Each one is
// { name, repo, demo } (demo only when the team published one). ui.js turns them into links.
// Only clear matches are listed; the other ideas have no "built" entry.
/** MalCom: covert data sharing over Bluetooth and sound. Matches BlueSecret and ToneCom. */
const malcom = { name: 'MalCom', repo: 'https://github.com/allnash/MalCom' };
export const ideas = [
  {
    id: 'bluesecret',
    name: 'BlueSecret',
    author: 'Nash Gadre',
    topic: 'Bluetooth security',
    question: 'Could two AI agents use Bluetooth to talk behind your back?',
    simple:
      'Imagine two robots blinking in the same rhythm. A lookout spots the pattern without knowing what it means.',
    labels: ['Laptop agent', 'Pattern check', 'Phone agent'],
    picture: ['laptop', 'scan', 'phone'],
    star: [
      'Two devices can show bursts of Bluetooth activity even when their apps are quiet.',
      'Spot a pair of agents that might be coordinating without permission.',
      'Compare two made-up activity logs. Count how often both devices are active at once.',
      'The matching sample shares four bursts. A review flag asks a person to check why.',
    ],
    title: 'Compare two activity logs',
    scope: 'Defensive simulation',
    notes:
      'Each row contains twelve fictional time windows. The score divides shared active windows by all windows active on either device. A score of 75% triggers review in this example. Normal device discovery could also create a match.',
    limit: 'No Bluetooth hardware, messages or radio traffic are used. The score cannot establish intent.',
    built: malcom,
  },
  {
    id: 'sqlite-ledger',
    name: 'SQLite Ledger',
    author: 'Thomas Barrasso',
    topic: 'Data integrity',
    question: 'How can you tell if someone quietly changed an old record?',
    simple:
      'Each notebook page carries a stamp made from its words and the stamp before it. Change a page and the stamps stop matching.',
    labels: ['New entry', 'Linked stamps', 'Saved ledger'],
    picture: ['paper', 'chain', 'database'],
    star: [
      'A shared log can look normal after someone edits a past entry.',
      'Allow new entries and make changes to the past easy to catch.',
      'Hash each entry with the previous stamp. Keep a separate copy of the final stamp.',
      'Editing row two breaks verification at row two. Removing the last row also fails the saved check.',
    ],
    title: 'Try changing the log',
    scope: 'SHA-256 in the browser',
    notes:
      'The browser recomputes SHA-256 over the previous 64 lowercase hex characters and the UTF-8 entry. The loadable SQLite extension in the repo uses the same rule and rejects updates and deletes on its log table.',
    limit:
      'The page keeps a checkpoint in memory. A real deployment needs an independently protected checkpoint, file permissions and schema controls.',
    source: ['SQLite extension', 'https://github.com/wilsonwu-ai/sundai-hack-154/tree/main/prototypes/sqlite'],
    ref: ['SQLite extension guide', 'https://www.sqlite.org/loadext.html'],
    built: {
      name: 'SQLite Ledger',
      repo: 'https://github.com/LastByteLLC/sqlite-ledger',
      demo: 'https://lastbytellc.github.io/sqlite-ledger/',
    },
  },
  {
    id: 'tonecom',
    name: 'ToneCom',
    author: 'Nash Gadre',
    topic: 'Audio privacy',
    question: 'What would unusual sound activity look like on two machines?',
    simple:
      'Picture a quiet classroom. Two desks keep tapping at the same time. A teacher can notice the timing without hearing a word.',
    labels: ['Sound level A', 'Shared peaks', 'Sound level B'],
    picture: ['speaker', 'sound', 'speaker'],
    star: [
      'A room can carry sounds between machines that have no network connection.',
      'Find moments when two devices register unusually loud sounds together.',
      'Mark peaks in two fictional sound meters and compare the marked moments.',
      'At the starting level, the paired example has three shared peaks. Music in the same room could explain them too.',
    ],
    title: 'Compare two sound meters',
    scope: 'Silent simulation',
    notes:
      'The two series contain invented loudness scores from 0 to 10. Select a minimum level to see which peaks still qualify. Three shared peaks trigger review in this exercise.',
    limit: 'No microphone, speaker, fan control, recording or audio transmission is involved.',
    built: malcom,
  },
  {
    id: 'private-forms',
    name: 'Private Forms',
    author: 'Gabriel Montague',
    topic: 'Encrypted computation',
    question: 'Can an assistant fill one box without reading the rest of the form?',
    simple:
      'Think of three locked drawers. A helper points to the right drawer. Only you can open it and check what goes in the box.',
    labels: ['Private record', 'Encrypted choice', 'One form field'],
    picture: ['id', 'lock', 'paper'],
    star: [
      'A form asks for one reference number. An assistant might see the whole record.',
      'Let the assistant choose the right field while keeping the numbers private.',
      'A local rule reads the field label. An encrypted calculation keeps only the corresponding value.',
      'Choosing the booking field fills in 427. The other two encrypted slots decrypt to zero.',
    ],
    title: 'Fill a sample form',
    scope: 'Encrypted selection',
    notes:
      'This prototype tests a piece of the proposed browser agent. A fixed label matcher replaces model inference. Microsoft SEAL multiplies a BFV-encrypted record by a public selection mask. Your browser decrypts the result.',
    limit:
      'Both roles run on one device. The label and field choice are public. There is no remote model, password entry, real health data or form submission.',
    ref: seal,
  },
  {
    id: 'network',
    name: '3D Network Inspector',
    author: 'Hunter Harris',
    topic: 'Spatial privacy',
    question: 'Where does your information go after it leaves an app?',
    simple:
      'Imagine looking down at a town. Turn the map and follow the roads from your phone to the places that get your data.',
    labels: ['On device', 'App services', 'Third party'],
    star: [
      'It can be hard to see which outside companies receive data from an app.',
      'Show where a piece of information crosses a privacy boundary.',
      'Rotate a three-dimensional map of six fictional services. Follow the route to each destination.',
      'The analytics path reaches a third party. The notes path stays on the device.',
    ],
    title: 'Turn the network map',
    scope: 'Interactive 3D projection',
    notes:
      'Each device has three coordinates. Rotation changes the viewpoint and perspective projection draws the scene. Select a destination to isolate its route and see the data that travels there.',
    limit:
      'This browser prototype explores the Vision Pro concept with sample traffic. It does not capture packets or require a headset.',
    built: { name: 'Vision Pro Quantum Lab', repo: 'https://github.com/hunterh37/NullSpace' },
  },
  {
    id: 'anonymizer',
    name: 'Family Anonymizer',
    author: 'Nilli Martinez',
    topic: 'Everyday privacy',
    question: 'What personal details are hiding in a question for an AI assistant?',
    simple:
      'Cover names and numbers with little stickers before you show someone a letter. Read it again to catch any spots you missed.',
    labels: ['Draft message', 'Cover details', 'Review draft'],
    picture: ['paper', 'mask', 'envelope'],
    star: [
      'A family member wants help rewriting a note that includes contact details.',
      'Remove identifying details before sharing the note with a chatbot.',
      'Find common contact patterns and any names you specify. Replace each with a reusable label.',
      'The preview hides the sample name, email and phone number. You decide whether the rest is safe to share.',
    ],
    title: 'Preview a safer message',
    scope: 'Local text filter',
    notes:
      'The filter matches common email addresses, North American phone numbers and whole names supplied in the name box. Repeated values keep the same label. Everything stays in the tab.',
    limit:
      'Other names, addresses and details that identify someone indirectly can slip through. Use invented examples and review the result yourself.',
  },
  {
    id: 'ads-b',
    name: 'ADS-B Route Check',
    author: 'Christian Clay',
    topic: 'Position data',
    question: 'How far is a reported aircraft position from the planned route?',
    simple:
      'Draw a line on a map, then put down dots where a toy plane says it flew. Measure the biggest gap between a dot and the line.',
    labels: ['Planned route', 'Reported track', 'Over limit'],
    star: [
      'Aircraft broadcast their positions through a system called ADS-B. A reported track can drift away from the plan.',
      'Measure how far each sample sits from the nearest point on a planned route.',
      'Plot a fictional flight, measure each gap in kilometres and highlight the largest one.',
      'The detour crosses the example limit. Weather or a changed clearance could also explain it.',
    ],
    title: 'Compare two flight paths',
    scope: 'Synthetic route',
    notes:
      'This small, flat map uses kilometres. For each point the model computes the nearest location on every route segment and takes the shortest distance. Change the review threshold to see which points qualify.',
    limit:
      'These invented tracks cannot verify a real position or tell you why a flight changed course. This is a classroom illustration only.',
    ref: ['FAA overview of ADS-B', 'https://www.faa.gov/air_traffic/technology/adsb'],
  },
  {
    id: 'rust',
    name: 'OpenSSL in Rust',
    author: 'Gabriel Montague',
    topic: 'Formal verification',
    question: 'How do we check a new implementation of a familiar algorithm?',
    simple:
      'Give the same puzzle to two people. Compare their answers, then check whether two of the rules always work the same way.',
    labels: ['Same message', 'Two calculations', 'Compare hashes'],
    picture: ['paper', 'gears', 'verified'],
    star: [
      'A tiny mistake in code that computes a digital fingerprint can change every answer.',
      'Start with one algorithm available in OpenSSL and check it against a second implementation.',
      'Run SHA-256 in Rust and in the browser. Separately, ask a logic solver to check two rules inside the algorithm.',
      'The sample digests match. Z3 found no counterexample to either rule for any three 32-bit inputs.',
    ],
    title: 'Compare two SHA-256 digests',
    scope: 'Rust compiled to WebAssembly',
    notes:
      'A small Rust implementation hashes up to 1,024 UTF-8 bytes. Web Crypto supplies an independent answer. The repository includes Z3 bit-vector checks for the Choose and Majority expressions against FIPS 180-4.',
    limit:
      'These two proofs cover hand-transcribed expressions. The full hash function, compiler, library and timing behaviour remain outside their scope.',
    source: ['Rust code and proofs', 'https://github.com/wilsonwu-ai/sundai-hack-154/tree/main/prototypes/rust'],
    ref: nist,
    built: { name: 'verissl', repo: 'https://github.com/big-help-ai/verissl' },
  },
  {
    id: 'quantaveil',
    name: 'QuantaVeil',
    author: 'Tejas Vishe',
    topic: 'Private credentials',
    question: 'Can a website check an age rule without asking for your birthday?',
    simple:
      'A trusted adult checks your age and stamps a ticket. The person at the door only needs to check the stamp.',
    labels: ['Demo issuer', 'Signed answer', 'Age check'],
    picture: ['id', 'seal', 'verified'],
    star: [
      'A site needs to know if you meet an age rule. A full ID reveals much more.',
      'Let a site check a signed answer using a hash-based signature.',
      'A fictional issuer signs a yes or no tied to the site, rule and a fresh challenge. Try changing the answer.',
      'An unchanged answer verifies. Flipping the answer invalidates the signature, even when the new answer says yes.',
    ],
    title: 'Verify a signed age check',
    scope: 'SLH-DSA signature',
    notes:
      'The issuer sees a sample age. A fresh SLH-DSA-SHA2-128f key signs the claim in your browser. The verifier needs only the public key, claim and signature. The separate Over18 demo shows how a zero-knowledge proof works.',
    limit:
      'This is a hash-based signature demonstration. It does not implement the proposed end-to-end post-quantum zero-knowledge system or establish anyone’s real age.',
    source: ['Try Over18 Proof', 'over18.html'],
    ref: ['NIST hash-based signatures', 'https://csrc.nist.gov/pubs/fips/205/final'],
  },
  {
    id: 'keywords',
    name: 'Encrypted Keywords',
    author: 'Ted Schwartz',
    topic: 'Encrypted computation',
    question: 'Can a reviewer check for one word without reading the message?',
    simple:
      'A magic lunchbox can answer “Is there an apple?” while the lid stays closed. The reviewer learns just yes or no.',
    labels: ['Four words', 'Encrypted test', 'One answer'],
    picture: ['envelope', 'lock', 'verified'],
    star: [
      'Checking for a particular word usually means reading the entire message.',
      'Return one answer while keeping the other words and the number of matches private from the reviewer.',
      'Encrypt four word positions. Combine matches while encrypted and open just the result.',
      'Checking for “apple” returns yes whether the word appears once or twice. A missing word gives no.',
    ],
    title: 'Check a word while encrypted',
    scope: 'Homomorphic computation',
    notes:
      'Choose four words from a six-word dictionary. Each position becomes an encrypted row of six flags. The BFV calculation combines them with an OR operation and keeps only the selected word’s slot. The key holder decrypts the result.',
    limit:
      'The requested word is public. This one-tab demonstration uses Microsoft SEAL and fresh keys. Repeated queries could disclose more. No production post-quantum security guarantee is implied.',
    ref: seal,
    built: { name: 'Sealed Message', repo: 'https://github.com/tedschw/sealed-message' },
  },
  {
    id: 'babelguard',
    name: 'BabelGuard',
    author: 'Eduardo Baena',
    topic: 'Agent permissions',
    question: 'Can you stop an unauthorized handoff without reading the message?',
    simple:
      'A mail carrier checks the sender, address and type of parcel against a list. The letter can stay sealed.',
    labels: ['Sender', 'Permission gate', 'Recipient'],
    picture: ['laptop', 'gate', 'phone'],
    star: [
      'Two agents might exchange messages that a person cannot interpret.',
      'Restrict which agents can exchange which kinds of data.',
      'Compare sender, destination and data type with an explicit list of approved handoffs. Block every other combination.',
      'A public summary can reach the editor. A private record is blocked, whatever language the agents use.',
    ],
    title: 'Test an agent handoff',
    scope: 'Local policy check',
    notes:
      'This experiment makes a deterministic decision from three labels and records a reason. Change the sample language and the decision stays the same. The rule reads no message content.',
    limit:
      'A deployment would need authenticated identities, trustworthy labels and control of every route. A permitted channel could still carry an inappropriate message.',
    ref: ['NIST zero trust architecture', 'https://csrc.nist.gov/pubs/sp/800/207/final'],
    built: { name: 'BabelGuard', repo: 'https://github.com/ebaenamar/covert-channel-auditor' },
  },
];
