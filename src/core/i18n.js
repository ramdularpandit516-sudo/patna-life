// Minimal bilingual UI dictionary (English + Hindi). Content items carry their own {en, hi} labels.
export const STRINGS = {
  en: {
    tagline: 'THE REAL BIHAR', play: 'Play', continue: 'Continue', newGame: 'New Game', profile: 'Character', settings: 'Settings',
    multiplayer: 'Co-op Room', credits: 'Credits & OSM', back: 'Back', close: 'Close', save: 'Save', cancel: 'Cancel',
    loading: 'Loading Patna…', loadingWorld: 'Building real Patna from OpenStreetMap…', loadingReady: 'Patna is ready',
    menuSub: 'Live your own story in Patna. No forced missions. Real streets, real landmarks, your life.',
    menuHint: 'WASD move · Mouse look · E interact · Tab phone · V camera · F vehicle',
    enterName: 'Your name', male: 'Male', female: 'Female', startLife: 'Start Life in Patna', language: 'Language', english: 'English', hindi: 'हिंदी',
    outfit: 'Outfit colour', skin: 'Skin tone', hair: 'Hair', continueSaved: 'Resume saved life', createNew: 'Start a new life',
    wallet: 'Cash', bank: 'Bank', phone: 'Phone', jobs: 'Work', properties: 'Property', inventory: 'Bag', bankApp: 'Bank', map: 'Map', social: 'Co-op', settingsApp: 'Settings',
    closePhone: 'Close phone', call: 'Call', send: 'Send', chat: 'Room chat', chatEmpty: 'No messages yet. Say namaste!',
    nearbyJobs: 'Work near you', allJobs: 'All professions', startShift: 'Start shift', endShift: 'End shift', onShift: 'On shift', shiftDone: 'Shift complete!', noShift: 'No active shift',
    profession: 'Profession', pay: 'Pay', steps: 'tasks', apply: 'Choose profession', current: 'Current', needJob: 'Choose a work first.',
    buy: 'Buy', sell: 'Sell', owned: 'Owned', use: 'Use', qty: 'Qty', empty: 'Empty', shop: 'Shop', sellItems: 'Sell permitted goods', buyItems: 'Buy',
    insufficient: 'Not enough money', bought: 'Bought', sold: 'Sold', addedBank: 'Deposited to bank', withdrew: 'Withdrawn from bank', transferred: 'Sent', invalidAmount: 'Enter a valid amount',
    deposit: 'Deposit', withdraw: 'Withdraw', amount: 'Amount', sendMoney: 'Send to player', transactions: 'Transactions', noTx: 'No transactions yet',
    enterHome: 'Enter home', viewProperty: 'View property', buyProperty: 'Buy for', rentProperty: 'Rent for', rentPerDay: '/ game day', ownedTag: 'OWNED', rentedTag: 'RENTED', lockedTag: 'LOCKED', rentOut: 'Put on rent', stopRentOut: 'Stop renting out', rentIncome: 'Rent income', weekly: 'per game day', depositLabel: 'Deposit', access: 'You live here', propertyLocked: 'Door is locked. Unlock it inside first.',
    decorate: 'Decorate', decorShop: 'Furniture & decor', propertyPrice: 'Price', rentNow: 'Rent', buyNow: 'Buy', alreadyOwned: 'Already yours', rentCost: 'Rent contract',
    shiftStart: 'Shift started', shiftEnd: 'Shift finished', taskDone: 'Task done', driveTo: 'Go to', interact: 'Interact', talk: 'Talk', leave: 'Bye', showShop: 'Show shop', showProperty: 'Show properties', askWork: 'Ask for work', aboutPatna: 'Ask about Patna',
    pressETalk: 'Talk', pressEShop: 'Open shop', pressEProperty: 'Property', pressEEnter: 'Go inside', pressEExit: 'Exit home', pressEVehicle: 'Drive', pressEExitVehicle: 'Exit vehicle', pressEJob: 'Work', pressEDeliver: 'Deliver / pick up', pressEUse: 'Use',
    sleep: 'Sleep until morning', toggleLights: 'Lights', toggleFan: 'Fan', toggleTV: 'TV', toggleDoor: 'Door', lockDoor: 'Lock / unlock', toggleSit: 'Sit / stand', useFridge: 'Open fridge & eat', useComputer: 'Use computer (study)', useCupboard: 'Open cupboard (storage)', cook: 'Cook Maggi / chai', exitHome: 'Leave home', lightSwitch: 'Light switch', bed: 'Bed', chair: 'Chair', tv: 'TV', fridge: 'Fridge', computer: 'Computer', cupboard: 'Cupboard', kitchen: 'Kitchen', frontDoor: 'Front door', window: 'Window', fan: 'Ceiling fan', decorPlant: 'Money plant', decorSofa: 'Sofa', decorShelf: 'Bookshelf', decorCooler: 'Cooler', decorCharpai: 'Charpai', decorArt: 'Wall art',
    slept: 'You slept well. Good morning!', lightsOn: 'Lights on', lightsOff: 'Lights off', fanOn: 'Fan on', fanOff: 'Fan off', tvOn: 'TV on', tvOff: 'TV off', fridgeOpen: 'Fridge open', fridgeClosed: 'Fridge closed', ate: 'You ate', cooked: 'Cooked hot Maggi', studied: 'Studied for a while', sat: 'Sat down', stood: 'Stood up', cookedNeed: 'You need chai patti / Maggi in your bag', storageEmpty: 'Cupboard is empty', stored: 'Stored', took: 'Taken',
    energy: 'Energy', health: 'Health', day: 'Day', saved: 'Life saved', loaded: 'Welcome back', autosaved: 'Autosaved', newLife: 'New life started in Patna',
    room: 'Room', copy: 'Copy', copied: 'Copied', leaveRoom: 'Leave room', createRoom: 'Create co-op room', joinRoom: 'Join room', roomCode: 'Room code', connect: 'Connect', connected: 'Connected', connecting: 'Connecting…', disconnected: 'Disconnected', host: 'Host', guest: 'Guest', online: 'online', players: 'Players',
    gfxLow: 'Low', gfxMedium: 'Medium', gfxHigh: 'High', gfxAuto: 'Auto', renderScale: 'Render scale', shadows: 'Shadows', drawDistance: 'Draw distance', masterVolume: 'Volume', showFps: 'Show FPS', resetSave: 'Reset all progress', resetConfirm: 'Reset your saved life? This cannot be undone.', yesReset: 'Yes, reset',
    vehicleEnter: 'Vehicle', speed: 'Speed', fuel: 'Fuel', damage: 'Damage', horn: 'Horn', headlights: 'Headlights', engineOff: 'Out of fuel!', noVehicle: 'No vehicle nearby',
    taxiPassenger: 'Pick up passenger', taxiDrop: 'Drop passenger', dropHere: 'Complete stop', parcelPick: 'Pick up parcel', delivered: 'Parcel delivered', stopDone: 'Stop complete', returnToWork: 'Finish at',
    tip: 'Tip', controls: 'Controls', controlsText: 'WASD move/drive · Mouse look · Shift run · Space jump/brake · E interact · F vehicle · H horn · L lights · V camera · Tab phone · M map · Esc pause',
    pause: 'Paused', resume: 'Resume', quitToMenu: 'Quit to menu', resumeHint: 'Click Resume to capture the mouse again',
    landmarkDiscovered: 'Discovered', osmAttrib: 'Map data © OpenStreetMap contributors · ODbL 1.0', gameVersion: 'Web prototype v1.0 · Real OSM Patna',
    questNone: 'Free roam — live your own Patna story', questPhone: 'Press Tab to open your phone', questTalk: 'Talk to Ramu at the chai stall', questWork: 'Open Phone → Work and start a shift', questProperty: 'Visit your kiraya kamra on Fraser Road',
    noMoneyBank: 'Not enough balance', target: 'Target', walk: 'Walk', run: 'Run', jump: 'Jump', sitting: 'Sitting', stoodUp: 'Stood up', tooFar: 'Too far away', notNow: 'Not available right now', closedNow: 'Closed now', opensAt: 'Opens at', weatherNow: 'Weather', catSunny: 'Sunny', catCloudy: 'Cloudy', catRain: 'Rain', catHeavy: 'Heavy rain', catThunder: 'Thunderstorm', catFog: 'Foggy',
    defaultName: 'Patna Ka Nawab', defaultNameHi: 'पटना का नवाब', yes: 'Yes', no: 'No', done: 'Done', select: 'Select', remove: 'Remove', info: 'Info', tutorial: 'How to live in Patna', tutorialBody: 'Free roam. Talk to people (E). Buy chai or litti. Open your phone (Tab) to pick a profession, start a shift, check your bank, or enter your home. Sleep in your bed to start the next day. Everything is saved automatically in this browser.', gotIt: 'Samjha! Let’s go',
  },
  hi: {
    tagline: 'असली बिहार', play: 'खेलें', continue: 'जारी रखें', newGame: 'नया जीवन', profile: 'किरदार', settings: 'सेटिंग्स',
    multiplayer: 'सह-खेल कमरा', credits: 'श्रेय और OSM', back: 'वापस', close: 'बंद करें', save: 'सेव', cancel: 'रद्द',
    loading: 'पटना लोड हो रहा है…', loadingWorld: 'OpenStreetMap से असली पटना बन रहा है…', loadingReady: 'पटना तैयार है',
    menuSub: 'पटना में अपनी कहानी जियो। कोई ज़बरदस्ती का मिशन नहीं। असली सड़कें, असली जगहें, आपकी ज़िंदगी।',
    menuHint: 'WASD चलें · Mouse देखें · E बात करें · Tab फ़ोन · V कैमरा · F गाड़ी',
    enterName: 'आपका नाम', male: 'पुरुष', female: 'महिला', startLife: 'पटना में जीवन शुरू करें', language: 'भाषा', english: 'English', hindi: 'हिंदी',
    outfit: 'कपड़ों का रंग', skin: 'त्वचा का रंग', hair: 'बाल', continueSaved: 'सेव किया जीवन जारी रखें', createNew: 'नया जीवन शुरू करें',
    wallet: 'नकद', bank: 'बैंक', phone: 'फ़ोन', jobs: 'काम', properties: 'प्रॉपर्टी', inventory: 'झोला', bankApp: 'बैंक', map: 'नक्शा', social: 'सह-खेल', settingsApp: 'सेटिंग्स',
    closePhone: 'फ़ोन बंद करें', call: 'कॉल', send: 'भेजें', chat: 'कमरे की चैट', chatEmpty: 'अभी कोई संदेश नहीं। नमस्ते कहो!',
    nearbyJobs: 'आस-पास के काम', allJobs: 'सारे पेशे', startShift: 'शिफ्ट शुरू करें', endShift: 'शिफ्ट छोड़ें', onShift: 'शिफ्ट पर', shiftDone: 'शिफ्ट पूरी!', noShift: 'कोई शिफ्ट नहीं',
    profession: 'पेशा', pay: 'तनख्वाह', steps: 'काम', apply: 'पेशा चुनें', current: 'अभी', needJob: 'पहले कोई काम चुनें।',
    buy: 'खरीदें', sell: 'बेचें', owned: 'आपका', use: 'इस्तेमाल', qty: 'संख्या', empty: 'खाली', shop: 'दुकान', sellItems: 'बेचने योग्य सामान', buyItems: 'खरीदें',
    insufficient: 'पैसे कम हैं', bought: 'खरीदा गया', sold: 'बिका', addedBank: 'बैंक में जमा', withdrew: 'बैंक से निकाले', transferred: 'भेजे गए', invalidAmount: 'सही रकम डालें',
    deposit: 'जमा करें', withdraw: 'निकालें', amount: 'रकम', sendMoney: 'किसी खिलाड़ी को भेजें', transactions: 'लेन-देन', noTx: 'अभी कोई लेन-देन नहीं',
    enterHome: 'घर में जाएं', viewProperty: 'प्रॉपर्टी देखें', buyProperty: 'खरीदें', rentProperty: 'किराए पर लें', rentPerDay: '/ खेल दिन', ownedTag: 'आपका', rentedTag: 'किराए पर', lockedTag: 'ताला', rentOut: 'किराए पर दें', stopRentOut: 'किराया बंद करें', rentIncome: 'किराया आमदनी', weekly: 'प्रति खेल दिन', depositLabel: 'जमानत', access: 'आप यहाँ रहते हैं', propertyLocked: 'दरवाज़े पर ताला है। पहले अंदर से खोलें।',
    decorate: 'सजावट', decorShop: 'फर्नीचर और सजावट', propertyPrice: 'कीमत', rentNow: 'किराए पर लें', buyNow: 'खरीदें', alreadyOwned: 'पहले से आपका', rentCost: 'किराया अनुबंध',
    shiftStart: 'शिफ्ट शुरू', shiftEnd: 'शिफ्ट पूरी', taskDone: 'काम हुआ', driveTo: 'यहाँ जाएं', interact: 'करें', talk: 'बात करें', leave: 'अलविदा', showShop: 'दुकान दिखाओ', showProperty: 'प्रॉपर्टी दिखाओ', askWork: 'काम माँगो', aboutPatna: 'पटना के बारे में पूछो',
    pressETalk: 'बात करें', pressEShop: 'दुकान खोलें', pressEProperty: 'प्रॉपर्टी', pressEEnter: 'अंदर जाएं', pressEExit: 'घर से बाहर', pressEVehicle: 'गाड़ी चलाएं', pressEExitVehicle: 'गाड़ी से उतरें', pressEJob: 'काम करें', pressEDeliver: 'डिलीवरी / पिकअप', pressEUse: 'इस्तेमाल',
    sleep: 'सुबह तक सोएं', toggleLights: 'लाइट', toggleFan: 'पंखा', toggleTV: 'टीवी', toggleDoor: 'दरवाज़ा', lockDoor: 'ताला / खोलें', toggleSit: 'बैठें / खड़े हों', useFridge: 'फ्रिज खोलें और खाएं', useComputer: 'कंप्यूटर (पढ़ाई)', useCupboard: 'अलमारी (सामान रखें)', cook: 'मैगी / चाय बनाएं', exitHome: 'घर से बाहर', lightSwitch: 'लाइट स्विच', bed: 'बिस्तर', chair: 'कुर्सी', tv: 'टीवी', fridge: 'फ्रिज', computer: 'कंप्यूटर', cupboard: 'अलमारी', kitchen: 'रसोई', frontDoor: 'मुख्य दरवाज़ा', window: 'खिड़की', fan: 'छत का पंखा', decorPlant: 'मनी प्लांट', decorSofa: 'सोफा', decorShelf: 'किताबों की अलमारी', decorCooler: 'कूलर', decorCharpai: 'चारपाई', decorArt: 'दीवार की पेंटिंग',
    slept: 'अच्छी नींद आई। सुप्रभात!', lightsOn: 'लाइट जल गई', lightsOff: 'लाइट बंद', fanOn: 'पंखा चालू', fanOff: 'पंखा बंद', tvOn: 'टीवी चालू', tvOff: 'टीवी बंद', fridgeOpen: 'फ्रिज खुला', fridgeClosed: 'फ्रिज बंद', ate: 'आपने खाया', cooked: 'गरम मैगी बनी', studied: 'थोड़ी देर पढ़ाई हुई', sat: 'बैठ गए', stood: 'खड़े हो गए', cookedNeed: 'झोले में चाय पत्ती / मैगी चाहिए', storageEmpty: 'अलमारी खाली है', stored: 'रख दिया', took: 'निकाल लिया',
    energy: 'ऊर्जा', health: 'सेहत', day: 'दिन', saved: 'जीवन सेव हुआ', loaded: 'वापसी पर स्वागत है', autosaved: 'ऑटोसेव', newLife: 'पटना में नया जीवन शुरू',
    room: 'कमरा', copy: 'कॉपी', copied: 'कॉपी हुआ', leaveRoom: 'कमरा छोड़ें', createRoom: 'सह-खेल कमरा बनाएं', joinRoom: 'कमरे में शामिल हों', roomCode: 'कमरा कोड', connect: 'जुड़ें', connected: 'जुड़ गए', connecting: 'जुड़ रहे हैं…', disconnected: 'कट गए', host: 'होस्ट', guest: 'मेहमान', online: 'ऑनलाइन', players: 'खिलाड़ी',
    gfxLow: 'कम', gfxMedium: 'मध्यम', gfxHigh: 'ज़्यादा', gfxAuto: 'ऑटो', renderScale: 'रेंडर स्केल', shadows: 'परछाइयां', drawDistance: 'दूरी', masterVolume: 'आवाज़', showFps: 'FPS दिखाएं', resetSave: 'सारी प्रगति मिटाएं', resetConfirm: 'सेव किया जीवन मिटाना है? यह वापस नहीं होगा।', yesReset: 'हाँ, मिटाएं',
    vehicleEnter: 'गाड़ी', speed: 'रफ़्तार', fuel: 'ईंधन', damage: 'नुकसान', horn: 'हॉर्न', headlights: 'हेडलाइट', engineOff: 'ईंधन खत्म!', noVehicle: 'पास कोई गाड़ी नहीं',
    taxiPassenger: 'सवारी बिठाएं', taxiDrop: 'सवारी उतारें', dropHere: 'यहाँ पूरा करें', parcelPick: 'पार्सल उठाएं', delivered: 'पार्सल पहुँचा', stopDone: 'पड़ाव पूरा', returnToWork: 'यहाँ काम खत्म करें',
    tip: 'सलाह', controls: 'कंट्रोल', controlsText: 'WASD चलें/चलाएं · Mouse देखें · Shift दौड़ें · Space कूदें/ब्रेक · E बात/काम · F गाड़ी · H हॉर्न · L लाइट · V कैमरा · Tab फ़ोन · M नक्शा · Esc रुकें',
    pause: 'रुका हुआ', resume: 'फिर खेलें', quitToMenu: 'मेन्यू पर जाएं', resumeHint: 'माउस पकड़ने के लिए फिर खेलें दबाएं',
    landmarkDiscovered: 'मिल गया', osmAttrib: 'नक्शा © OpenStreetMap योगदानकर्ता · ODbL 1.0', gameVersion: 'वेब प्रोटोटाइप v1.0 · असली OSM पटना',
    questNone: 'खुली घूमो — अपनी पटना कहानी जियो', questPhone: 'फ़ोन खोलने के लिए Tab दबाएं', questTalk: 'गांधी मैदान चाय स्टॉल पर रामू से बात करें', questWork: 'फ़ोन → काम खोलें और शिफ्ट शुरू करें', questProperty: 'फ्रेजर रोड अपने किराए के कमरे पर जाएं',
    noMoneyBank: 'बैंक में पैसे कम हैं', target: 'लक्ष्य', walk: 'चलो', run: 'दौड़ो', jump: 'कूदो', sitting: 'बैठे हैं', stoodUp: 'खड़े हो गए', tooFar: 'बहुत दूर है', notNow: 'अभी उपलब्ध नहीं', closedNow: 'अभी बंद', opensAt: 'खुलेगा', weatherNow: 'मौसम', catSunny: 'धूप', catCloudy: 'बादल', catRain: 'बारिश', catHeavy: 'तेज़ बारिश', catThunder: 'आंधी-तूफ़ान', catFog: 'कोहरा',
    defaultName: 'पटना का नवाब', defaultNameHi: 'पटना का नवाब', yes: 'हाँ', no: 'नहीं', done: 'ठीक', select: 'चुनें', remove: 'हटाएं', info: 'जानकारी', tutorial: 'पटना में कैसे जिएं', tutorialBody: 'खुली दुनिया। लोगों से बात करो (E)। चाय या लिट्टी खरीदो। फ़ोन (Tab) में पेशा चुनो, शिफ्ट शुरू करो, बैंक देखो, या अपने घर जाओ। बिस्तर पर सोकर अगला दिन शुरू करो। सब कुछ इसी ब्राउज़र में अपने आप सेव होता है।', gotIt: 'समझ गए! चलो',
  },
};

// Extra keys added for the HUD / phone / co-op screens.
Object.assign(STRINGS.en, {
  coop: 'Co-op', received: 'Money received', unlocked: 'Unlocked', abandoned: 'Shift abandoned', roadsidePaid: 'Roadside help paid',
  enter: 'Enter', landmarks: 'Landmarks', editLook: 'Edit look', night: 'Night', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening',
});
Object.assign(STRINGS.hi, {
  coop: 'साथी', received: 'पैसे मिले', unlocked: 'खुला', abandoned: 'शिफ्ट छोड़ दी', roadsidePaid: 'सड़क सहायता का भुगतान',
  enter: 'अंदर जाओ', landmarks: 'प्रसिद्ध जगहें', editLook: 'रूप बदलो', night: 'रात', morning: 'सुबह', afternoon: 'दोपहर', evening: 'शाम',
});

// Additional keys used by main.js (welcome toasts, vehicle delivery, cooking, cameras).
Object.assign(STRINGS.en, {
  welcome: 'Welcome to Patna, {name}!', welcomeBack: 'Welcome back, {name}', saveReset: 'Save cleared', vehicleDelivered: 'delivered outside the showroom',
  rented: 'Rented', boughtProperty: 'Property bought', cookNeed: 'Nothing to cook — buy chawal, chai patti or maggi first',
  firstPerson: 'First-person camera', thirdPerson: 'Third-person camera', showShop: 'Show shop', pressE: 'Press E', shiftTaskHint: 'Do the task at the glowing spot',
  noCharge: 'Room rent applies — sleep at home to start a new day', sleepGuest: 'Sleep request sent to host', vehicleLocked: 'This vehicle is not yours — shifts provide company vehicles',
});
Object.assign(STRINGS.hi, {
  welcome: 'पटना में स्वागत है, {name}!', welcomeBack: 'वापसी पर स्वागत है, {name}', saveReset: 'सेव मिटा दी गई', vehicleDelivered: 'शोरूम के बाहर डिलीवर',
  rented: 'किराए पर मिला', boughtProperty: 'प्रॉपर्टी खरीदी', cookNeed: 'पकाने के लिए कुछ नहीं — पहले चावल, चाय पत्ती या मैगी खरीदो',
  firstPerson: 'फर्स्ट-पर्सन कैमरा', thirdPerson: 'थर्ड-पर्सन कैमरा', showShop: 'दुकान खोलो', pressE: 'E दबाओ', shiftTaskHint: 'चमकती जगह पर काम करो',
  noCharge: 'रूम का किराया लगता है — नया दिन शुरू करने के लिए घर पर सोओ', sleepGuest: 'होस्ट को सोने का संदेश भेजा', vehicleLocked: 'यह गाड़ी आपकी नहीं है — शिफ्ट में कंपनी गाड़ी मिलती है',
});
Object.assign(STRINGS.en, {
  inJail: 'You are in lock-up right now', leaveBuilding: 'Leave building',
  needInterview: 'Clear the Patna Techworks HR interview first', tooHot: 'Wanted level is too high — police are alert',
  noCase: 'No open case', needHearing: 'Court hearing is needed first (or wait out the sentence)',
  alreadyHired: 'You are already hired', unknownShop: 'Unknown shop', unknownSkill: 'Unknown skill',
  alreadyHeard: 'Hearing already done today', outsideWorkplace: 'Go to the company office on Boring Road for this shift',
});
Object.assign(STRINGS.hi, {
  inJail: 'आप इस समय हिरासत में हैं', leaveBuilding: 'इमारत से बाहर निकलो',
  needInterview: 'पहले पटना टेकवर्क्स का HR इंटरव्यू पास करो', tooHot: 'वांटेड लेवल बहुत ज़्यादा है — पुलिस सतर्क है',
  noCase: 'कोई लंबित केस नहीं', needHearing: 'पहले कोर्ट में सुनवाई करवाओ (या सज़ा का समय पूरा करो)',
  alreadyHired: 'आप पहले से नियुक्त हो', unknownShop: 'अज्ञात दुकान', unknownSkill: 'अज्ञात कौशल',
  alreadyHeard: 'आज की सुनवाई हो चुकी है', outsideWorkplace: 'इस शिफ्ट के लिए बोरिंग रोड स्थित कंपनी ऑफिस जाओ',
});
export { formatHourRange } from './util.js';

let current = 'en';
export function setLang(lang) { current = lang === 'hi' ? 'hi' : 'en'; }
export function getLang() { return current; }
export function t(key) { return (STRINGS[current] && STRINGS[current][key]) || STRINGS.en[key] || key; }
/** Pick localized label from {en, hi} or string. */
export function L(obj, fallback = '') {
  if (obj == null) return fallback;
  if (typeof obj === 'string') return obj;
  return obj[current] || obj.en || obj.hi || fallback;
}
export function fmtMoney(n) {
  const v = Math.round(Number(n) || 0);
  const neg = v < 0;
  const s = Math.abs(v).toString();
  // Indian grouping: last 3, then groups of 2.
  let out = s.length <= 3 ? s : s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + s.slice(-3);
  return (neg ? '-₹' : '₹') + out;
}
