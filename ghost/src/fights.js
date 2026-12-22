// The fights, beat by beat, and what is said in them. Only data, so that tools/voices.mjs can read it too.
// dir:   he attacks with `move`; go that way in time. `back` is what you answer with.
// mash:  you are holding each other; hammer the key.        combo: one press for each blow in `hits`.
// aim:   put the mark on a target and hit it.               kick:  one press, and he flies.
// say: [who, line] is said as the beat begins.
export const FIGHTS = {
  truck: [
    { k: 'dir', d: 'left', cam: 'overMe', move: 'hook', say: ['AMBUSHER', "You should have stayed in your truck!"] },
    { k: 'combo', cam: 'side', hits: ['jab', 'cross'] },
    { k: 'dir', d: 'down', cam: 'low', move: 'lead', back: 'gut' },
    { k: 'mash', t: 5, cam: 'overHim', label: 'Hold him off', end: 'knee', say: ['AMBUSHER', "Die here, American!"] },
    { k: 'aim', cam: 'overMe', spots: [['ribs', 1.12], ['jaw', 1.56]], say: ['RUSK', "Not today."] },
    { k: 'aim', cam: 'low', spots: [['head', 1.6]], last: true },
  ],
  cole1: [
    { k: 'dir', d: 'right', cam: 'overMe', move: 'lead', say: ['COLE', "Come on, Captain. Show me what he's so worried about."] },
    { k: 'dir', d: 'left', cam: 'side', move: 'hook', back: 'cross' },
    { k: 'combo', cam: 'side', hits: ['jab', 'jab', 'cross'] },
    { k: 'mash', t: 5, cam: 'overHim', label: 'Break free', end: 'knee', say: ['COLE', "Is that all you've got?"] },
    { k: 'dir', d: 'down', cam: 'low', move: 'hook', back: 'gut', say: ['RUSK', "You talk too much."] },
    { k: 'aim', cam: 'side', spots: [['knee', 0.62], ['jaw', 1.58]], last: true },
  ],
  cole2: [
    { k: 'dir', d: 'left', cam: 'overMe', move: 'hook', say: ['COLE', "You should've stayed down, Captain."] },
    { k: 'dir', d: 'down', cam: 'low', move: 'cross', back: 'gut' },
    { k: 'mash', t: 6, cam: 'front', label: 'Break his grip', behind: true, end: 'elbow', say: ['COLE', "Go to sleep. It's easier."] },
    { k: 'combo', cam: 'side', hits: ['jab', 'cross', 'hook'], say: ['RUSK', "You first."] },
    { k: 'aim', cam: 'overMe', spots: [['throat', 1.48], ['ribs', 1.12]] },
    { k: 'dir', d: 'right', cam: 'side', move: 'lead', back: 'cross', say: ['COLE', "I can do this all night."] },
    { k: 'mash', t: 5, cam: 'overHim', label: 'Push him off', end: 'knee' },
    { k: 'kick', cam: 'wide', say: ['RUSK', "I can't. So let's finish it."] },
    { k: 'aim', cam: 'low', spots: [['head', 1.6]], last: true },
  ],
  office: [
    { k: 'mash', t: 6, cam: 'front', label: 'Break his grip', behind: true, end: 'elbow', say: ['ZALMAY', "Shh. Sleep now, American."] },
    { k: 'dir', d: 'right', cam: 'overMe', move: 'hook' },
    { k: 'dir', d: 'left', cam: 'low', move: 'lead', back: 'gut', say: ['ZALMAY', "Good. The last one was too easy."] },
    { k: 'combo', cam: 'side', hits: ['jab', 'cross'] },
    { k: 'aim', cam: 'side', spots: [['throat', 1.48], ['ribs', 1.12]] },
    { k: 'dir', d: 'down', cam: 'overMe', move: 'hook', back: 'cross', say: ['ZALMAY', "Stay down!"] },
    { k: 'mash', t: 5, cam: 'overHim', label: 'Push him off', end: 'knee', say: ['RUSK', "You first."] },
    { k: 'kick', cam: 'wide' },
    { k: 'aim', cam: 'low', spots: [['jaw', 1.58]], last: true },
  ],
};
FIGHTS.cole2hand = FIGHTS.cole2.filter((_, i) => ![2, 5].includes(i)); // you broke his hand: he can't hold on to you
FIGHTS.cole2help = [...FIGHTS.cole2.slice(0, 4), FIGHTS.cole2[8]];       // Zalmay does the rest
