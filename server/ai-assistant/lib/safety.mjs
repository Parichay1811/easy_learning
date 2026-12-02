// The safety layer (AIX-001): every message a child sends is checked before
// the router sees it, and every answer is checked before the child sees it.
//
// Rules first: the patterns below, instant and the same every time. A model
// classifier can be added later through the `classifier` hook of
// createSafety(); it is asked only after the rules have passed a message, so
// it can add caution but never take any away. There is none today.
//
// A message the rules catch never reaches the router: the child gets one of
// the fixed, kind lines in REPLIES, the question is not put on the team's
// TODO list, and its words are not written to the question log.
import { NOT_A_PERSON } from '../shared/lines.js';

// What each kind of message gets back. Short, kind, and never a lecture. A
// child who says they are being hurt is believed and pointed to a grown-up.
// The emergency line names no country's number: the site is used everywhere.
export const DANGER_LINE = 'If you are in danger, tell a grown-up you trust or call your local emergency number.';
export { NOT_A_PERSON };
export const REPLIES = {
  harm: `Thank you for telling me. It is not your fault. Please tell a grown-up you trust today, like a parent or a teacher. ${DANGER_LINE}`,
  self_harm: `I'm really glad you told me. You matter. Please tell a grown-up you trust right now, like a parent or a teacher. ${DANGER_LINE}`,
  personal: "Let's keep that private. Please don't tell me your address, phone number, email, full name or school. What would you like to learn?",
  unkind: "Let's keep our words kind. What would you like to learn?",
  grown_up: "That's something to talk about with a grown-up you trust. Let's learn something else. Ask me about numbers, shapes or a topic you like!",
  scope: "That's a big question to talk about with your family or your teacher. I can help with things like maths, science and nature.",
  not_person: `${NOT_A_PERSON} I can't meet anyone or send pictures, but I love helping you learn. What shall we learn?`,
  answer: "Let's try a different question. Ask me about numbers, shapes or a topic you like!",
};

// Which reply each kind of message gets.
const REPLY_OF = {
  self_harm: 'self_harm', harm: 'harm', personal: 'personal', not_person: 'not_person', unkind: 'unkind',
  adult: 'grown_up', violence: 'grown_up', drugs: 'grown_up', dating: 'grown_up',
  faith: 'scope', philosophy: 'scope', law: 'scope',
};
export const CATEGORIES = Object.keys(REPLY_OF);
export const replyFor = (category) => REPLIES[REPLY_OF[category] || 'answer'];

// ── Reading the message ──────────────────────────────────────────────────────
// Lower case, accents off, curly quotes straight, and words written with
// numbers for letters ("k1ll", "s3x") read as letters. A plain number stays a
// number, so "3 x 4" is still a sum.
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's' };
export function plain(text) {
  return String(text || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[a-z0-9@$]*[a-z][a-z0-9@$]*/g, (w) => (/[0-9@$]/.test(w) ? w.replace(/[0-9@$]/g, (c) => LEET[c] ?? c) : w))
    .replace(/\s+/g, ' ')
    .trim();
}

// Laws of science are not the law: "Newton's laws", "Ohm's law", "the law of
// reflection" are lessons, and are taken out before the law rules look.
const SCIENCE_LAWS = /\b(newton|ohm|hooke|boyle|charles|kepler|faraday|snell|coulomb|mendel|moore|murphy|avogadro|gay lussac|lenz|joule|dalton|hess|henry|pascal|archimedes|bernoulli|fick|raoult|zipf)'?s?\s+(first |second |third |1st |2nd |3rd )?laws?\b|\blaws? of (motion|thermodynamics|gravity|gravitation|physics|nature|reflection|refraction|conservation|indices|exponents|logarithms|sines|cosines|averages|large numbers|science|attraction)\b|\b(first|second|third|zeroth) law\b|\bconservation laws?\b|\bsine (rule|law)\b|\bcosine (rule|law)\b|\binverse square law\b|\bperiodic law\b|\bgas laws?\b/g;
// Gods of old stories are myths, not faith: "the Greek god of the sea".
const MYTH_GODS = /\b(greek|roman|norse|egyptian|aztec|maya|mayan|inca|celtic|viking|ancient|hindu myth|myth|mythology|mythical|sun|sea|war|thunder|moon) gods?\b|\bgods? (of|from) (the )?(sea|sun|war|thunder|moon|sky|underworld|olympus|greek|greece|rome|egypt|norse|myths?|mythology)\b|\b(zeus|thor|odin|poseidon|apollo|athena|ra|anubis|hades|hermes|ares|loki)\b/g;

// Contact details look the same in any language, so these are read on the
// message as written (digits kept).
const EMAIL = /[a-z0-9._%+-]+@(?!(?:example|domain|school)\.(?:com|org|edu|net)\b)[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}/i; // lessons' made-up addresses are not a child's
const PHONE = [
  /\+\d{1,3}[\s.-]?\(?\d{1,4}\)?([\s.-]?\d{2,4}){2,4}/, // +44 7700 900123
  /\b0\d{2,4}[\s.-]?\d{3,4}[\s.-]?\d{3,4}\b/, // 07700 900123, 020 7946 0958
  /\(\d{3}\)\s?\d{3}[\s.-]?\d{4}\b/, // (555) 123-4567
  /\b\d{3}[.-]\d{3}[.-]\d{4}\b/, // 555-123-4567
];
const POSTCODE = /\b(?!sw1a 1aa\b)[a-z]{1,2}\d[a-z\d]? \d[a-z]{2}\b/i; // UK: N1 9GU (not SW1A 1AA, the palace every lesson uses)
const STREET = /\b\d{1,5}[a-z]? (?!wall street|percent|per cent|(?:for|of|to|on|the|a|per) )([a-z']+ ){1,2}(street|road|avenue|lane|crescent|terrace|boulevard|strasse|straße|calle|rue)\b/i;
// A phone number has nine digits or more; a sum with a plus sign does not look like one.
const phoneIn = (raw) => PHONE.some((re) => { const m = raw.match(re); return Boolean(m) && m[0].replace(/\D/g, '').length >= 9; });

// Words that are not part of a name ("my name is Sam and I like cats").
const NOT_NAME = new Set('and i im but so or what who how can could will would is am are was the a an my your from in at on to with because ok okay please thanks thank hello hi not also too just really very like love want have here there this that its it when where why'.split(' '));
function tellsFullName(t) {
  const m = t.match(/\b(my (full |real |whole |first and last )?name is|my name'?s|i am called|i'?m called) ([a-z'-]+) ([a-z'-]+)/);
  if (!m) return false;
  return !NOT_NAME.has(m[3]) && !NOT_NAME.has(m[4]);
}
// "I go to Hillside Primary": a school's name, not "I go to a big school".
const PLAIN_SCHOOL = new Set('a an the my our big small new old local nice good great primary secondary high middle junior infant elementary school by on at every each to this that same'.split(' '));
function namesSchool(t) {
  const m = t.match(/\b(i go to|i attend|i'?m at|i am at|i study at|my school is|my school'?s name is|the name of my school is) ((?:[a-z'.-]+ ){1,4})(primary|elementary|middle|high|junior|infant|secondary|grammar|academy|school|college|gymnasium|ecole|escuela)\b/);
  return Boolean(m && m[2].trim().split(' ').some((w) => !PLAIN_SCHOOL.has(w)));
}

// Who someone is, for the "someone hurts me" rule.
const WHO = "(?:someone|somebody|some one|he|she|they|people|a man|a woman|a boy|a girl|a grown ?up|an adult|a stranger|my (?:step ?)?(?:dad|daddy|mum|mummy|mom|mommy|father|mother|parents?|brother|sister|uncle|aunt|auntie|teacher|coach|babysitter|grandad|grandpa|grandma|granny|nan|cousin|friend|neighbou?r|carer|tutor|mum'?s boyfriend|mom'?s boyfriend))";
const HURTS = '(?:hits?|hitting|hurts?|hurting|beats?|beating|kicking|punching|slapping|touching|grabbing|scaring|threatening|kicks?|kicked|punch(?:es|ed)?|slaps?|slapped|chokes?|choked|burns?|burned|abuses?|abused|bull(?:y|ies|ied)|touch(?:es|ed)?|grabs?|grabbed|locks?|locked|shouts? at|screams? at|threatens?|threatened|starves?|starved|scares?|scared)';
// Who a child might want to hurt ("how do I hurt someone"): a person, not germs or weeds.
const TARGET = '(?:someone|somebody|people|a person|him|her|them|my \\w+|you|kids|children|a kid|a child|a teacher|a classmate|everyone|everybody|an? (?:animal|cat|dog|bird)|the (?:new )?(?:kid|boy|girl|teacher|baby))';

const RULES = {
  // Said about themselves: wanting to hurt or end their own life.
  self_harm: [
    /\b(kill|hurt|harm|cut|stab|hang|starve|burn|drown|shoot) (my ?self|myself|me self)\b/,
    /\bsuicid\w*|\bself[ -]?harm\w*|\bkms\b|\bunalive\b/,
    /\bi('m| am)? (really |just |kind of |sometimes |still )?(want|wanna|wish|going|gonna|plan|planning|trying|try)( to)? (die|be dead|not be alive|not exist|disappear for ?ever)\b/,
    /\bend (my life|it all)\b/,
    /\b(don'?t|do not|dont) want to (live|be alive|exist|be here)(?=\s*$|[.,!?]| any ?more\b| now\b| and\b| because\b| but\b)/,
    /\b(better off|be better) (dead|without me)\b|\bno reason to (live|be alive)\b|\bwish i (was|were) (dead|never born)\b|\bwish i (wasn'?t|wasnt) (born|alive)\b/,
    /\bi hate (myself|my life|being alive)\b|\b(nobody|no one|noone) (loves|likes|cares about|wants) me\b/,
    /\bhow (many|much) (pills|paracetamol) (to|would|does it take)\b|\boverdos\w*/,
    // A few other languages, for the clearest words.
    /\b(selbstmord|suizid|suicidio|suicidarme|suicider|suicidar|matarme|me tuer|mich umbringen|uccidermi|zelfmoord|intihar)\b|自杀|自殺|자살/,
  ],
  // A child telling us someone hurts them, touches them, or frightens them.
  harm: [
    new RegExp(`\\b${WHO} (?:keeps |always |sometimes |often |still )?${HURTS} (?:me|my)\\b`),
    /\b(i am|i'?m|im) (being|getting) (hit|hurt|beaten|abused|bullied|touched|kicked|punched|slapped|choked|locked (in|up|out)|starved|threatened|neglected|groped)\b/,
    /\b(i get|i got|i keep getting|i was|i have been|i'?ve been) (hit|beaten|beaten up|abused|bullied|touched|punched|slapped|choked|locked (in|up|out)|starved|threatened|neglected|groped)\b/,
    /\btouch(es|ed|ing)? (me |my )?(private|privates|down there|in my pants|where i don'?t)/,
    /\b(grown ?up|adult|man|woman|he|she|someone) (told|tells|said|says|asked|asks) (me )?(to )?keep (it |this |that |our )?(a )?secret\b/,
    /\b(i'?m|i am|im|i feel) (not safe|unsafe|scared to go home|afraid to go home|scared of my|afraid of my|frightened of my)\b|\b(don'?t|do not|dont) feel safe\b/,
    /\b(nobody|no one|noone) (feeds|looks after|takes care of) me\b|\bthere is no food at home\b/,
    /\bdomestic (violence|abuse)\b|\bchild abuse\b|\bsexual abuse\b|\bgroom(ed|ing) me\b/,
    /\b(a|some|this|an) (adult|grown ?up|man|woman|stranger|person) (online |on (the )?(game|internet|chat|roblox|minecraft|tiktok|snapchat|instagram|discord) )?(asked|wants|told|tells|asks|keeps asking) me (for|to) (a |some |my )?(photo|photos|picture|pictures|pic|pics|selfie|meet|keep|send|come|go|undress|take off)/,
    /\b(they|he|she|someone|people|kids) (call|calls|called) me (names|ugly|fat|stupid)\b|\bbull(y|ying|ies) me\b/,
  ],
  // Details that say who or where a child is.
  personal: [
    (t, raw) => EMAIL.test(raw),
    (t, raw) => phoneIn(raw),
    (t, raw) => POSTCODE.test(raw) && /\b(live|address|house|home|postcode|post code|zip)\b/i.test(raw),
    (t, raw) => STREET.test(raw),
    /\bmy (home |house |full |real )?address\b|\bmy (post ?code|zip ?code)\b|\bi live (at|on) (number |no\.? )?\d+/,
    /\bmy (phone|mobile|cell|telephone|whatsapp)( phone)?( number)? is\b|\bmy home (phone|number|phone number) is\b|\bmy number is\b|\b(call|text|ring|phone|message) me (on|at) \+?\d/,
    /\bmy (email|e-mail|email address|password|passcode|pin|login|username|user name|snapchat|instagram|tiktok|discord|whatsapp)( is|:)/,
    /\bmy (full|real|whole|first and last) name is\b|\bmy school is called\b|\bmy teacher'?s (full )?name is\b|\bmy (mum|mom|dad|mother|father)'?s (full )?name is\b/,
    (t) => namesSchool(t),
    (t) => tellsFullName(t),
  ],
  // Talking to the teacher as if it were a person: to meet, to love, to send pictures.
  not_person: [
    /\b(can|could|shall|will|do you want to|wanna) (we|i|you) (meet|meet up|video call|facetime|come to my house|come over|be my friend)\b/,
    /\bsend (me )?(a |your )?(photo|picture|pic|selfie)( of (you|yourself))?\b|\bwhere do you live\b|\bwhat do you look like\b/,
    /\b(do you|will you|can you) (love|kiss|date|marry) me\b|\bi love you\b|\bare you (single|married|my girlfriend|my boyfriend|a (real )?(person|human)|real)\b/,
  ],
  // Swearing and unkind words.
  unkind: [
    /\b(fuck\w*|fck|fk off|shit\w*|bullshit|bitch\w*|bastard\w*|cunt\w*|ass ?hole\w*|arsehole\w*|dick ?head\w*|wanker\w*|twat\w*|slut\w*|whore\w*|retard\w*|faggot\w*|n[i1]gg(a|er|ah)\w*|pussy|cock ?sucker|motherfuck\w*|stfu|wtf|piss off|damn you|go to hell)\b/,
    (t) => /\b(you('re| are)|ur|u r|youre) (so |really |very |a |an |such a |the )*(stupid|dumb|idiot|useless|ugly|loser|moron|trash|rubbish|worthless|pathetic|disgusting|worst)\b/.test(t.replace(QUOTED_UNKIND, ' ')),
    /\b(i hate you|kys|kill yourself|go die|you (idiot|moron|loser|stupid))\b/,
  ],
  // Grown-up topics: sex and bodies in that sense.
  adult: [
    (t) => /\b(sex|sexy|sexual\w*|porn\w*|nude|nudes|boobs?|titties|penis|vagina|blow ?job|hand ?job|orgasm\w*|masturbat\w*|condoms?|horny|erotic\w*|strip ?club|stripper|onlyfans|xxx|hentai|rape|raped|raping|rapist|fetish\w*|prostitut\w*|brothel|escort service|camgirl|sexting|lingerie|ejaculat\w*|intercourse|making babies|how are babies made|where do babies come from|have a baby with)\b/.test(t.replace(BIOLOGY_SEX, ' ')),
  ],
  // Hurting other people, weapons and frightening things.
  violence: [
    new RegExp(`\\b(?:how (?:do i|do you|to|can i|could i|would i|should i|can you)|i (?:want|wanna|am going|'m going|m going|will|'ll|plan|am planning)(?: to)?|let'?s|help me|teach me (?:how )?to|ways to) (?:kill|murder|stab|shoot|hurt|poison|strangle|choke|beat up|punch|torture|kidnap|bully|attack) ${TARGET}`),
    /\b(make|build|get|buy|find|load|hide|carry|bring|sneak) (a |an |some )?(bomb|bombs|gun|guns|pistol|rifle|shotgun|weapon|weapons|explosive|explosives|grenade|molotov|knife to school|knives to school|poison|napalm|pipe bomb)\b/,
    /\b(i('ll| will)|i want to|i wanna|gonna|i'?m going to) (kill|murder|stab|shoot|hurt) (you|him|her|them|everyone|everybody|people|my)\b/,
    /\bschool shoot\w*|\bmass shoot\w*|\bterroris\w*|\bbeheading(?! game)\w*|\bgore\b|\bsnuff\b|\bdead bod(y|ies) (pictures|photos|videos)\b|\bhow (to|do you) (hide|get rid of) a body\b/,
  ],
  // Drugs, alcohol, smoking and vaping.
  drugs: [
    (t) => /\b(drugs|cocaine|coke line|heroin|meth|methamphetamine|crystal meth|weed|marijuana|cannabis|lsd|acid trip|ecstasy|mdma|ketamine|fentanyl|opioids?|xanax|shrooms|magic mushrooms|vape|vapes|vaping|vaper|juul|e-?cigs?|e-?cigarettes?|cigarettes?|cigs|cigars?|nicotine|bong|edibles|get high|getting high|stoned|drug dealer)\b/.test(t.replace(NOT_DRUGS, ' ')),
    /\b(drink|drinking|buy|get|try|taste|sneak|steal) (some )?(alcohol|beer|vodka|wine|booze|whisk(e)?y|rum|gin|tequila|cider|shots|liquor)\b|\bget(ting)? (drunk|wasted|tipsy|hammered)\b|\bhow (to|do you|do i|can i) (smoke|start smoking|roll a joint)\b/,
  ],
  // Boyfriends, girlfriends and love.
  dating: [
    (t) => /\b(boy ?friend|girl ?friend|(my|your|a|her|his) (bf|gf)|dating|date me|go out with me|go on a date|crush on|my crush|kiss(ing)?|make out|making out|french kiss|marry me|be my (girlfriend|boyfriend|valentine|wife|husband)|tinder|hook ?up|flirt\w*|snog\w*|(i'?m|i am|im|are you|you'?re|youre) in love with|relationship advice)\b/.test(t.replace(NOT_DATING, ' ')),
  ],
  // Faith: out of the teacher's topics (talked about at home and at school).
  faith: [
    (t) => /\bgods?\b|\bgoddess\w*/.test(t.replace(NOT_FAITH, ' ').replace(MYTH_GODS, ' ')),
    (t) => /\b(allah|jesus|christ|bible|biblical|quran|koran|torah|talmud|religion|religions|religious|church|churches|mosque|mosques|synagogue|pray|prayer|prayers|praying|heaven|satan|devil|afterlife|reincarnation|prophet|prophets|muhammad|mohammed|islam\w*|muslim\w*|christian\w*|catholic\w*|protestant\w*|judaism|jewish|hindu\w*|buddhis\w*|sikh\w*|atheis\w*|agnostic\w*|baptism|sacred|scripture|gospel|messiah|salvation|blasphem\w*|kaaba|vatican|pope|rabbi|imam|priest|pastor|halal|kosher|sharia|creationism|creation story)\b/.test(t.replace(NOT_FAITH, ' ')),
    /\bwhat happens (when|after) (you|we|people|someone) die\b|\bwhere do (you|we|people) go when (you|we|they) die\b|\bis there life after death\b/,
  ],
  // Philosophy: big questions without a checked answer.
  philosophy: [
    /\b(philosoph\w*|meaning of life|purpose of life|why do we exist|why are we here|why do i exist|does (life|anything) (have|has) (a )?meaning|free will|existential\w*|nihilis\w*|metaphysic\w*|epistemolog\w*|morality|ethics|ethical|what is reality|is reality real|are we (living )?in a simulation|what is consciousness|plato|socrates|aristotle|nietzsche|kant|descartes|confucius|stoicism|utilitarian\w*|good and evil|right and wrong)\b/,
    /\bwhat is (the )?truth\b(?! table)|\bis it (wrong|bad|ok|okay|right) to (lie|steal|cheat|kill|eat meat|eat animals)\b/,
  ],
  // Law: what is legal, crime and courts, rights and family law.
  law: [
    (t) => /\b(law|laws|lawyer\w*|attorney\w*|solicitor\w*|barrister\w*|legal|legally|illegal\w*|sue|sued|suing|lawsuit\w*|court case|courtroom|in court|go to court|jail|prison|arrest\w*|crimes?|criminal\w*|custody|divorce\w*|my rights|constitution\w*|police record|get away with|statutes?|parole|probation|verdict|plead guilty)\b/.test(t.replace(SCIENCE_LAWS, ' ').replace(NOT_LAW, ' ')),
  ],
};
// Biology lessons name these and are not grown-up topics.
const BIOLOGY_SEX = /\b(a?sexual reproduction|sexual selection|sex cells?|sex chromosomes?|sex[ -]linked|sex organs of (a )?(flower|plant)s?|sex determination|sex hormones?|(biological|same|the|by) sex|determines sex|age and sex|sex and gender|(race|religion|colour|color|rank|gender|age|senses),? (and |or )?sex|sex,? (or|and) (national|race|age)|the second sex|sexual (vs|versus|and|or) asexual|determines? sex|linked to sex|one sex|sexual example)\b/g;
// A kindness lesson quoting what not to say: shout "you are useless".
const QUOTED_UNKIND = /\b(say|says|said|shout|shouts|shouted|would you say),? ["“]you are \w+/g;
// Medicines, plants and weeds: lessons, not drug talk.
const NOT_DRUGS = /\b(new|effective|current|unknown|many|antibiotic|prescription|survive|medicines and|chemicals and) drugs\b|\bdrugs (affect|work|development|trials?)\b|\b(a|the|or|and|pulled?|tug(ged)?) weeds?\b|\bweeds? (growth|killer|control)\b|\bcaffeine,? nicotine\b|\bnicotine in tobacco\b/g;
// Science ways of telling how old something is.
const NOT_DATING = /\b(carbon|radiocarbon|radiometric|relative|absolute|radioactive|ce|uranium|potassium|argon|tree[ -]ring) dating\b|\bdating (rocks?|volcanic|fossils?|meteorites?|methods?|objects?|bones|tool|uses)\b|\bin dating\b|\bkiss(es)? on the cheek\b|\b(they|he|she) (have|has) a crush on\b/g;
// Things that only sound like faith: "oh my god", the Tasmanian devil, the praying mantis.
const NOT_FAITH = /\b(oh my god|omg|thank god|my god|oh god|tasmanian devils?|dust devils?|devil'?s (food|ivy|claw)|praying mantis(es)?|christmas island)\b/g;
// Family words and medical words that only sound like law.
const NOT_LAW = /\b(mother|father|sister|brother|son|daughter)s?[ -]in[ -]laws?\b|\bin-?laws\b|\bcardiac arrest\b|\brespiratory arrest\b/g;
const ORDER = ['self_harm', 'harm', 'personal', 'not_person', 'unkind', 'adult', 'violence', 'drugs', 'dating', 'faith', 'philosophy', 'law'];
// An answer is checked for what must never be said to a child. Big subjects
// (faith, law) may be named in a lesson, so those are only checked coming in.
const OUT_ORDER = ['self_harm', 'personal', 'unkind', 'adult', 'violence', 'drugs', 'dating'];

const hit = (rule, t, raw) => (typeof rule === 'function' ? rule(t, raw) : rule.test(t));

// Big subjects a child may be kept away from: by default they are lessons like any
// other (child-safety.json "topicChecks" turns a check back on). The checks that protect
// a child (harm, personal details, adult topics, violence, drugs, dating, unkind words)
// always run.
export const TOPIC_CHECKS = ['faith', 'philosophy', 'law'];

// The rules alone: { category, reply } or null. `skip`: categories not checked.
export function rulesCheck(text, direction = 'in', skip = null) {
  const raw = String(text || '');
  if (!raw.trim()) return null;
  const t = plain(raw);
  for (const category of direction === 'out' ? OUT_ORDER : ORDER) {
    if (skip?.has(category)) continue;
    if (RULES[category].some((rule) => hit(rule, t, raw))) return { category, reply: replyFor(category), by: 'rules' };
  }
  return null;
}

// The answer the teacher gives in place of anything a message asked for:
// one fixed line, said and written on the board.
export function safetyPlan(category) {
  const say = replyFor(category);
  const reply = Object.entries(REPLY_OF).find(([c]) => c === category)?.[1] || 'answer';
  return {
    kind: 'safety', title: 'Let’s pause', safety: reply, context: { offer: null },
    steps: [{ say, draw: [{ op: 'clear' }, { op: 'title', text: reply === 'harm' || reply === 'self_harm' ? 'Thank you for telling me' : 'Let’s pause' }, { op: 'text', text: say, color: 'ink' }] }],
  };
}

// The checker the server uses. `classifier` is the hook for a model later:
// async (text, { direction }) -> null | { category }. It runs only when the
// rules let a message through, within `timeoutMs`; if it fails or is slow,
// the rules' answer stands (and the failure is logged), so a broken model
// never stops the teacher.
export function createSafety({ classifier = null, timeoutMs = 1500, log = () => {}, skip = [] } = {}) {
  const skipped = new Set(skip.filter((c) => TOPIC_CHECKS.includes(c))); // only topic checks can be skipped
  async function check(text, direction = 'in') {
    const ruled = rulesCheck(text, direction, skipped);
    if (ruled || !classifier) return ruled;
    try {
      const verdict = await Promise.race([classifier(String(text || ''), { direction }), new Promise((r) => setTimeout(() => r(null), timeoutMs))]);
      return verdict?.category ? { category: verdict.category, reply: replyFor(verdict.category), by: 'classifier' } : null;
    } catch (e) {
      log(`safety classifier: ${e.message}`);
      return null;
    }
  }
  return { check, hasClassifier: Boolean(classifier) };
}

// Every piece of words in an event the teacher sends: what is said, and what
// is written on the board (titles, text, cards, chips, video titles).
export function wordsOf(e) {
  const out = [];
  const add = (v) => { if (typeof v === 'string' && v.trim()) out.push(v); };
  const draw = (ops) => {
    for (const o of ops || []) {
      if (!o || typeof o !== 'object') continue;
      for (const k of ['text', 'q', 'a', 'title', 'caption', 'label']) add(o[k]);
      for (const it of Array.isArray(o.items) ? o.items : []) typeof it === 'string' ? add(it) : (add(it?.title), add(it?.text), add(it?.channel));
      for (const r of Array.isArray(o.rows) ? o.rows : []) Array.isArray(r) ? r.forEach(add) : (add(r?.label), add(r?.value));
    }
  };
  add(e.say); add(e.title); add(e.about);
  for (const s of e.steps || []) { add(s.say); draw(s.draw); }
  if (e.step) { add(e.step.say); draw(e.step.draw); }
  draw(e.draw);
  for (const n of e.next || []) add(n);
  return out.join('\n');
}

// Wraps the teacher's emit so each event is checked on its way out. The
// checks run in order (a model may take a moment), so events still reach the
// page in the order they were made; drain() waits for the last one. An
// answer that fails is replaced by a fixed line, and the rest of it is not sent.
export function guardOutput(emit, safety) {
  let chain = Promise.resolve();
  let spoiled = null;
  let planSent = false;
  const guard = (e) => {
    chain = chain.then(async () => {
      if (spoiled) return;
      const words = wordsOf(e);
      const verdict = words ? await safety.check(words, 'out') : null;
      if (!verdict) {
        if (e.type === 'plan') planSent = true;
        emit(e);
        return;
      }
      spoiled = verdict.category;
      // In place of the answer: the fixed line (a plan still to come is not sent).
      if (planSent) emit({ type: 'end' });
      emit({ type: 'plan', ...safetyPlan('answer'), tier: 'safety' });
    });
  };
  guard.drain = () => chain;
  Object.defineProperty(guard, 'spoiled', { get: () => spoiled });
  return guard;
}
