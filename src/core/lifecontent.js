// Content for the life systems: enterable public buildings, auto rides, skills & career,
// justice (crimes / FIR / bail / court) and the five-chapter story arc.

export function skillLevel(xp) { return 1 + Math.floor((Number(xp) || 0) / 100); }
export function skillProgress(xp) { return ((Number(xp) || 0) % 100) / 100; }

export const SKILL_NAMES = {
  comms: { en: 'Communication', hi: 'कम्युनिकेशन', icon: '🗣️' },
  tech: { en: 'Computer & Tech', hi: 'कंप्यूटर और टेक', icon: '💻' },
  combat: { en: 'Combat', hi: 'दंगल / लड़ाई', icon: '🥊' },
  fitness: { en: 'Fitness', hi: 'फुर्ती', icon: '🏃' },
};

// Public buildings whose doors open real, furnished interiors (nothing is a facade-only button).
// `near` is the preferred doorstep; the LifeSystem relocates it to the nearest open ground if blocked.
export const PUBLIC_BUILDINGS = [
  {
    id: 'station', kind: 'station', icon: '🚉', near: [-1266, 1074], radius: 6.5, hours: [0, 24],
    name: { en: 'Patna Junction — Waiting Hall', hi: 'पटना जंक्शन — प्रतीक्षालय' },
    door: { en: 'Enter station waiting hall', hi: 'स्टेशन प्रतीक्षालय में जाओ' },
  },
  {
    id: 'police', kind: 'police', icon: '🚓', near: [-186, -339], radius: 5.0, hours: [0, 24],
    name: { en: 'Gandhi Maidan Police Station', hi: 'गांधी मैदान थाना' },
    door: { en: 'Enter police station', hi: 'थाने में जाओ' },
  },
  {
    id: 'hospital', kind: 'hospital', icon: '🏥', near: [947, -792], radius: 5.5, hours: [0, 24],
    name: { en: 'PMCH — OPD & Ward', hi: 'पीएमसीएच — ओपीडी और वार्ड' },
    door: { en: 'Enter PMCH hospital', hi: 'पीएमसीएच अस्पताल में जाओ' },
  },
  {
    id: 'college', kind: 'college', icon: '🎓', near: [502, -675], radius: 5.5, hours: [7, 21],
    name: { en: 'Patna College — Class Room', hi: 'पटना कॉलेज — कक्षा' },
    door: { en: 'Enter Patna College', hi: 'पटना कॉलेज में जाओ' },
  },
  {
    id: 'court', kind: 'court', icon: '⚖️', near: [-1120, 1330], radius: 5.5, hours: [10, 17],
    name: { en: 'Patna Civil Court', hi: 'पटना सिविल कोर्ट' },
    door: { en: 'Enter civil court', hi: 'सिविल कोर्ट में जाओ' },
  },
  {
    id: 'company', kind: 'company', icon: '💼', near: [-3592, -452], radius: 5.5, hours: [9, 19],
    name: { en: 'Patna Techworks — Office', hi: 'पटना टेकवर्क्स — ऑफिस' },
    door: { en: 'Enter Patna Techworks office', hi: 'पटना टेकवर्क्स ऑफिस में जाओ' },
  },
  {
    id: 'dhaba', kind: 'dhaba', icon: '🍽️', near: [-615, -160], radius: 5.5, hours: [8, 23],
    name: { en: 'Litti Chokha Rasoi — Dining', hi: 'लिट्टी चोखा रसोई — भोजन कक्ष' },
    door: { en: 'Enter the dhaba dining hall', hi: 'ढाबे के भोजन कक्ष में जाओ' },
  },
  {
    id: 'mall', kind: 'mall', icon: '🛍️', near: [-2270, 892], radius: 6.0, hours: [10, 22],
    name: { en: 'Bailey Road Mall', hi: 'बेली रोड मॉल' },
    door: { en: 'Enter Bailey Road Mall', hi: 'बेली रोड मॉल में जाओ' },
  },
];
export const BUILDING_BY_ID = Object.fromEntries(PUBLIC_BUILDINGS.map((b) => [b.id, b]));

// Auto-rickshaw destinations with real Patna drop points.
export const AUTO_DESTS = [
  { id: 'maidan', pos: [-600, -342], radius: 16, name: { en: 'Gandhi Maidan Gate', hi: 'गांधी मैदान गेट' } },
  { id: 'junction', pos: [-1262, 1072], radius: 16, name: { en: 'Patna Junction', hi: 'पटना जंक्शन' } },
  { id: 'fraser', pos: [-1270, 700], radius: 16, name: { en: 'Fraser Road Market', hi: 'फ्रेजर रोड बाज़ार' } },
  { id: 'kankarbagh', pos: [291, 1626], radius: 18, name: { en: 'Kankarbagh Mor', hi: 'कंकड़बाग मोड़' } },
  { id: 'rajendra', pos: [1340, 950], radius: 18, name: { en: 'Rajendra Nagar', hi: 'राजेंद्र नगर' } },
  { id: 'boring', pos: [-3630, -450], radius: 18, name: { en: 'Boring Road Crossing', hi: 'बोरिंग रोड क्रॉसिंग' } },
  { id: 'marine', pos: [804, -1132], radius: 18, name: { en: 'Marine Drive', hi: 'मरीन ड्राइव' } },
  { id: 'sahib', pos: [8010, 1790], radius: 20, name: { en: 'Takht Sri Patna Sahib', hi: 'तख्त श्री पटना साहिब' } },
];

/** Fare in rupees for a ride of `dist` metres: base ₹30 + ₹5.5 per 100 m + small night surcharge. */
export function autoFare(dist, hour = 12) {
  const base = 30 + dist * 0.055 + (hour >= 22 || hour < 5 ? dist * 0.012 + 10 : 0);
  return Math.max(30, Math.round(base / 5) * 5);
}

// Training activities (skills are real: they gate the interview, combat damage and sprint stamina).
export const TRAININGS = {
  comms: { cost: 150, xp: 36, icon: '🗣️', name: { en: 'Communication class', hi: 'कम्युनिकेशन क्लास' } },
  tech: { cost: 200, xp: 36, icon: '💻', name: { en: 'Computer class', hi: 'कंप्यूटर क्लास' } },
  combat: { cost: 100, xp: 32, icon: '🥊', name: { en: 'Akhara sparring', hi: 'अखाड़ा दंगल' } },
  fitness: { cost: 0, xp: 24, icon: '🏃', name: { en: 'Ground fitness drill', hi: 'मैदान फिटनेस ड्रिल' } },
};

export const INTERVIEW = {
  company: { en: 'Patna Techworks', hi: 'पटना टेकवर्क्स' },
  role: { en: 'Junior Associate', hi: 'जूनियर एसोसिएट' },
  passScore: 2,
  questions: [
    {
      q: { en: 'Why do you want to join Patna Techworks?', hi: 'आप पटना टेकवर्क्स में क्यों जुड़ना चाहते हैं?' },
      opts: [
        { en: 'Only for the salary', hi: 'सिर्फ तनख्वाह के लिए' },
        { en: 'To solve real problems for Patna businesses and grow with the company', hi: 'पटना के कारोबारों की असली समस्याएँ सुलझाना और कंपनी के साथ बढ़ना' },
        { en: 'I do not like working', hi: 'मुझे काम पसंद नहीं' },
      ],
      correct: 1,
    },
    {
      q: { en: 'A client is angry about a late delivery. What do you do?', hi: 'एक क्लाइंट देर से डिलीवरी पर नाराज़ है। आप क्या करेंगे?' },
      opts: [
        { en: 'Argue with the client', hi: 'क्लाइंट से बहस करूँगा' },
        { en: 'Ignore the message', hi: 'मैसेज नज़रअंदाज़ करूँगा' },
        { en: 'Listen, apologise, give a clear timeline and fix it', hi: 'सुनूँगा, माफी माँगूँगा, साफ समय बताऊँगा और ठीक करूँगा' },
        { en: 'Blame a teammate', hi: 'साथी पर दोष डालूँगा' },
      ],
      correct: 2,
    },
    {
      q: { en: 'You spot a mistake in your report at 4:55 PM. What do you do?', hi: 'शाम 4:55 पर आपको अपनी रिपोर्ट में गलती दिखती है। क्या करेंगे?' },
      opts: [
        { en: 'Hide it and go home', hi: 'छिपाकर घर चला जाऊँगा' },
        { en: 'Fix it, inform the manager and submit a corrected version', hi: 'ठीक करूँगा, मैनेजर को बताऊँगा और सुधरा संस्करण जमा करूँगा' },
        { en: 'Delete the file', hi: 'फाइल डिलीट कर दूँगा' },
        { en: 'Wait for someone else to notice', hi: 'किसी और के देखने का इंतज़ार करूँगा' },
      ],
      correct: 1,
    },
  ],
};

// Justice rules. Wanted level 0..3; each crime adds 1 (max 3).
export const CRIME_TYPES = {
  theft: { en: 'Theft', hi: 'चोरी', wanted: 1, loot: 150, jail: 30, fine: 300 },
  assault: { en: 'Assault', hi: 'मारपीट', wanted: 1, jail: 40, fine: 400 },
};
export function bailAmount(wanted) { return 250 * Math.max(1, wanted); }
export function fineAmount(wanted) { return 300 * Math.max(1, wanted); }
export function jailSeconds(wanted) { return 30 * Math.max(1, wanted); }

// The story arc. Goals are evaluated live against the profile; nothing is granted without doing it.
export const STORY = [
  {
    id: 'arrival',
    title: { en: 'Chapter 1 — A new life in Patna', hi: 'अध्याय 1 — पटना में नया जीवन' },
    intro: { en: 'You stepped off the train with a bag and a dream. Start small.', hi: 'तुम एक झोले और सपने के साथ ट्रेन से उतरे। छोटी शुरुआत करो।' },
    goals: [
      { id: 'talk', text: { en: 'Talk to Ramu at the chai stall (Gandhi Maidan)', hi: 'चाय स्टाल पर रामू से बात करो (गांधी मैदान)' }, check: (p) => (p.stats.chats || 0) >= 1 },
      { id: 'shift', text: { en: 'Complete your first work shift', hi: 'अपनी पहली शिफ्ट पूरी करो' }, check: (p) => (p.stats.shifts || 0) >= 1 },
    ],
  },
  {
    id: 'roots',
    title: { en: 'Chapter 2 — Earn your place', hi: 'अध्याय 2 — अपनी जगह बनाओ' },
    intro: { en: 'Patna rewards hard work. Save money and get a roof of your own.', hi: 'पटना मेहनत की कद्र करता है। पैसे बचाओ और अपनी छत लो।' },
    goals: [
      { id: 'save', text: { en: 'Keep ₹30,000 across cash + bank', hi: 'नकद + बैंक में ₹30,000 रखो' }, check: (p) => p.cash + p.bank >= 30000 },
      { id: 'home', text: { en: 'Own or rent a second home', hi: 'दूसरा घर खरीदो या किराए पर लो' }, check: (p) => p.properties.owned.length + p.properties.rented.length >= 2 },
    ],
  },
  {
    id: 'career',
    title: { en: 'Chapter 3 — A job with a chair', hi: 'अध्याय 3 — कुर्सी वाली नौकरी' },
    intro: { en: 'Improve your communication at Patna College, then crack the interview at Patna Techworks.', hi: 'पटना कॉलेज में कम्युनिकेशन सुधारो, फिर पटना टेकवर्क्स का इंटरव्यू पास करो।' },
    goals: [
      { id: 'interview', text: { en: 'Pass the Patna Techworks interview (Boring Road office)', hi: 'पटना टेकवर्क्स का इंटरव्यू पास करो (बोरिंग रोड ऑफिस)' }, check: (p) => !!p.career?.interviewPassed },
      { id: 'office', text: { en: 'Complete 2 office shifts', hi: '2 ऑफिस शिफ्ट पूरी करो' }, check: (p) => (p.career?.officeShifts || 0) >= 2 },
    ],
  },
  {
    id: 'wheels',
    title: { en: 'Chapter 4 — Wheels & respect', hi: 'अध्याय 4 — पहिया और इज़्ज़त' },
    intro: { en: 'A cycle, scooter, auto or car changes how Patna treats you. Keep your record clean too.', hi: 'साइकिल, स्कूटर, ऑटो या कार — पटना का नज़रिया बदल जाता है। रिकॉर्ड भी साफ रखो।' },
    goals: [
      { id: 'vehicle', text: { en: 'Own a vehicle (Bailey Road Auto Hub)', hi: 'अपना वाहन खरीदो (बेली रोड ऑटो हब)' }, check: (p) => (p.ownedVehicles || []).length >= 1 },
      { id: 'clean', text: { en: 'No pending case against you', hi: 'आप पर कोई लंबित केस न हो' }, check: (p) => (p.justice?.wanted || 0) === 0 },
    ],
  },
  {
    id: 'nawab',
    title: { en: 'Chapter 5 — Patna Ka Nawab', hi: 'अध्याय 5 — पटना का नवाब' },
    intro: { en: 'Buy your own home and see all of Patna. The city is yours.', hi: 'अपना घर खरीदो और पूरा पटना देखो। यह शहर तुम्हारा है।' },
    goals: [
      { id: 'ownhome', text: { en: 'Buy your own home in Patna', hi: 'पटना में अपना घर खरीदो' }, check: (p) => (p.properties.owned || []).length >= 1 },
      { id: 'stations', text: { en: 'Discover 8 landmarks across Patna', hi: 'पटना की 8 प्रसिद्ध जगहें खोजो' }, check: (p) => (p.seenLandmarks || []).length >= 8 },
    ],
  },
];

/** Story snapshot computed from the profile. */
export function storyState(p) {
  const chapters = STORY.map((ch, i) => {
    const goals = ch.goals.map((gl) => ({ id: gl.id, text: gl.text, done: !!gl.check(p) }));
    return { id: ch.id, index: i, title: ch.title, intro: ch.intro, goals, done: goals.every((gl) => gl.done) };
  });
  let current = chapters.findIndex((c) => !c.done);
  const complete = current === -1;
  if (complete) current = chapters.length - 1;
  return { chapters, current, complete, doneCount: chapters.filter((c) => c.done).length, total: chapters.length };
}
